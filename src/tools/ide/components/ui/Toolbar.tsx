"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { switchEditorMode } from "@/tools/ide/lib/editor-mode";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import {
  DEBUG_PANEL_IDS,
  ASSEMBLY_PANEL_IDS,
  BASIC_PANEL_IDS,
  EMULATOR_PANEL_IDS,
} from "@/tools/ide/lib/default-layout";
import { ResetIcon } from "./icons/ResetIcon";
import { PowerIcon } from "./icons/PowerIcon";
import { TurboIcon } from "./icons/TurboIcon";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { replaceSavedSourceQuestion } from "@/tools/ide/lib/confirm-questions";
import { listSavedSources } from "@/tools/ide/lib/persistence";
import { copyShareLink, openSavedProgram, openSourceFile, saveProgramAs } from "@/tools/ide/lib/programs";
import LoadModal from "./LoadModal";
import ExampleModal from "./ExampleModal";
import { examplesFor, type Example } from "@/tools/ide/lib/examples";
import MachineDropdown from "./MachineDropdown";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import SettingsModal from "./SettingsModal";
import ToolbarToolsMenu from "./ToolbarToolsMenu";
import ToolbarViewMenu from "./ToolbarViewMenu";
import { ToolbarSeparator } from "@/core/editor/components/ToolbarSeparator";
import { ToolbarButton } from "@/core/editor/components/ToolbarButton";

import { reportStorageFailure } from "@/tools/ide/lib/storage-report";

import TextPromptModal from "./TextPromptModal";
import { loadMachineConfig } from "@/tools/ide/lib/machine-manifest";
import { errorMessage } from "@/core/lib/errors";
import { useIsMac } from "@/core/hooks/useKeyboardShortcuts";
import { shortcutLabel } from "@/tools/ide/lib/shortcuts";
registerAllCpus();

export default function Toolbar() {
  const {
    machineId, fileName, loadExample,
    switchMachine, replaceSource, replaceBasicSource,
  } = useEditorStore();
  const editorMode = useEditorStore((s) => s.editorMode);
  const onMac = useIsMac();
  /** What Ctrl+B does to the buffer that is showing. */
  const buildVerb = editorMode === "basic" ? "Compile" : "Assemble";
  const hasBasic = useEditorStore((s) => s.basicDialect) !== null;
  const { runState } = useEmulatorStore();
  const {
    getVisiblePanelIds,
    toggleDebugPanels,
    toggleEmulatorPanels,
  } = useLayoutStore();
  const { onMachineReset, onPowerToggle, onBuildAndRun, onAssemble } = useActionsStore();
  const { fullSpeed, setFullSpeed } = useDisplayStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  /** The file input behind Open File. */
  const sourcePickerRef = useRef<HTMLInputElement>(null);
  const [savePromptOpen, setSavePromptOpen] = useState(false);
  // Ctrl+S is heard by the page, which opens this prompt through the store.
  const registerActions = useActionsStore((state) => state.register);
  useEffect(() => {
    registerActions({ onSaveSource: () => setSavePromptOpen(true) });
    return () => registerActions({ onSaveSource: null });
  }, [registerActions]);
  /** A name Save was given that a saved program already has: nothing is written until the question is answered. */
  const [pendingOverwrite, setPendingOverwrite] = useState<string | null>(null);
  const [exampleModalOpen, setExampleModalOpen] = useState(false);
  const [exampleList, setExampleList] = useState<Example[]>([]);
  const [exampleMachineName, setExampleMachineName] = useState("");

  const handleExampleClick = useCallback(async () => {
    try {
      const config = await loadMachineConfig(machineId);
      if (!config) throw new Error(`unknown machine ${machineId}`);
      const currentMode = useEditorStore.getState().editorMode;
      const examples = examplesFor(config, currentMode);
      if (examples.length === 0) {
        if (currentMode !== "basic") loadExample(machineId);
        return;
      }
      setExampleList(examples);
      setExampleMachineName((config.name ?? machineId) + (currentMode === "basic" ? " BASIC" : ""));
      setExampleModalOpen(true);
    } catch (e) {
      // The assembly example is loaded by the store, which says so itself if that fails too.
      if (editorMode !== "basic") loadExample(machineId);
      else useToastStore.getState().addToast(`Could not load the examples for ${machineId}: ${errorMessage(e)}`, "error");
    }
  }, [machineId, editorMode, loadExample]);

  const visibleIds = getVisiblePanelIds();
  const debugVisible = visibleIds.some((id) => (DEBUG_PANEL_IDS as readonly string[]).includes(id));
  const assemblyVisible = visibleIds.some((id) => (ASSEMBLY_PANEL_IDS as readonly string[]).includes(id));
  const basicVisible = visibleIds.some((id) => (BASIC_PANEL_IDS as readonly string[]).includes(id));
  const emulatorVisible = visibleIds.some((id) => (EMULATOR_PANEL_IDS as readonly string[]).includes(id));

  const isOn = runState !== "stopped";

  return (
    /*
      Wraps rather than clipping.

      This was a single non-wrapping row inside `h-screen overflow-hidden`, so
      anything past the right edge was gone: at 1280px the Debug toggle was
      clipped, at 820px everything from the gear rightwards was off-screen, and
      at 390px nine controls plus all four mode toggles were missing.
      `document.scrollWidth === clientWidth` and `scrollTo(9999, 0)` did nothing,
      so they were not merely hidden — they were unreachable, on screen sizes as
      ordinary as a 1280px laptop.

      Wrapping costs vertical space, which the dockable layout below absorbs
      because it is `flex-1 min-h-0`. That is the right trade against controls
      that cannot be pressed at all.
    */
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 bg-retro-navy/50 border-b border-retro-grid/50 text-sm">
      {/* Power / Reset / Turbo */}
      <ToolbarButton
        onClick={() => onPowerToggle?.()}
        tooltip={isOn ? "Power Off" : "Power On"}
        tooltipPosition="bottom"
        active={isOn}
        activeColor="cyan"
        className="!p-1"
      >
        <span className={isOn ? "text-status-ok" : "text-text-muted"}>
          <PowerIcon />
        </span>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => onMachineReset?.()}
        disabled={runState !== "running"}
        tooltip="Machine Reset"
        tooltipPosition="bottom"
        className="!p-1"
      >
        <ResetIcon />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => setFullSpeed(!fullSpeed)}
        tooltip={fullSpeed ? "Full speed (turbo)" : "Normal speed"}
        tooltipPosition="bottom"
        active={fullSpeed}
        activeColor="amber"
        className="!p-1"
      >
        <TurboIcon />
      </ToolbarButton>

      <ToolbarSeparator orientation="horizontal" className="h-5 mx-1" />

      {/* Machine Selector */}
      <MachineDropdown
        value={machineId}
        // switchMachine owns the flush-then-load; setting the three fields individually
        // left the outgoing source in the buffer, which auto-save then wrote under the
        // incoming machine's key.
        onChange={(m) => { switchMachine(m.id, m.cpu, m.defaultSyntax); }}
      />

      <ToolbarSeparator orientation="horizontal" className="h-5 mx-1" />

      {/* Build actions */}
      <button
        onClick={onBuildAndRun ?? undefined}
        className="px-2 py-0.5 bg-status-ok/20 text-status-ok hover:bg-status-ok/30 rounded text-sm border border-status-ok/30"
        title={`Build & Run (${shortcutLabel("buildAndRun", onMac)})`}
      >
        &#9654; Build &amp; Run
      </button>
      <button
        onClick={onAssemble ?? undefined}
        className="px-2 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm"
        title={`${buildVerb} only (${shortcutLabel("assemble", onMac)})`}
      >
        {buildVerb}
      </button>

      <ToolbarSeparator orientation="horizontal" className="h-5 mx-1" />

      {/* File operations */}
      <button onClick={handleExampleClick} className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm" title="Load example program">
        Example
      </button>
      <button
        onClick={() => setSavePromptOpen(true)}
        className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm"
        title="Save the program in this browser"
      >
        Save
      </button>
      <button onClick={() => setLoadModalOpen(true)} className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm" title="Load a saved program">
        Load
      </button>
      {/* A program from the user's own disk: Load reads only what was saved in this browser. */}
      <button
        onClick={() => sourcePickerRef.current?.click()}
        className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm"
        title="Open a source file from this device"
      >
        Open File
      </button>
      <input
        ref={sourcePickerRef}
        type="file"
        data-open-source
        accept=".asm,.s,.a,.inc,.z80,.a80,.a65,.bas,.txt,text/plain"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // The picker forgets its choice, so that the same file can be opened again after an edit.
          e.target.value = "";
          if (file) void openSourceFile(file);
        }}
      />
      <button
        onClick={() => void copyShareLink()}
        className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm"
        title="Copy shareable URL to clipboard"
      >
        Share
      </button>

      <ToolbarToolsMenu />

      <div className="flex-1" />

      {/* Settings */}
      <ToolbarButton
        onClick={() => setSettingsOpen(true)}
        tooltip="Settings"
        tooltipPosition="bottom"
        className="!p-1"
      >
        <svg width={14} height={14} viewBox="0 0 16 16" fill="currentColor">
          <path d="M8 10a2 2 0 100-4 2 2 0 000 4z" />
          <path fillRule="evenodd" d="M6.5 1a.5.5 0 00-.5.5v.7a5.5 5.5 0 00-1.7.7l-.5-.5a.5.5 0 00-.7 0l-1.1 1.1a.5.5 0 000 .7l.5.5A5.5 5.5 0 001.8 6.5H1a.5.5 0 00-.5.5v1.5a.5.5 0 00.5.5h.7a5.5 5.5 0 00.7 1.7l-.5.5a.5.5 0 000 .7l1.1 1.1a.5.5 0 00.7 0l.5-.5a5.5 5.5 0 001.7.7v.7a.5.5 0 00.5.5h1.5a.5.5 0 00.5-.5v-.7a5.5 5.5 0 001.7-.7l.5.5a.5.5 0 00.7 0l1.1-1.1a.5.5 0 000-.7l-.5-.5a5.5 5.5 0 00.7-1.7h.7a.5.5 0 00.5-.5V7a.5.5 0 00-.5-.5h-.7a5.5 5.5 0 00-.7-1.7l.5-.5a.5.5 0 000-.7L12.1 2.5a.5.5 0 00-.7 0l-.5.5a5.5 5.5 0 00-1.7-.7v-.7A.5.5 0 008.5 1h-2zM8 12a4 4 0 100-8 4 4 0 000 8z" clipRule="evenodd" />
        </svg>
      </ToolbarButton>

      <ToolbarViewMenu />

      {/* Panel Toggle Buttons */}
      <button
        onClick={() => switchEditorMode("assembly")}
        aria-pressed={assemblyVisible && editorMode === "assembly"}
        className={`px-3 py-0.5 rounded text-sm ${assemblyVisible && editorMode === "assembly" ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
      >
        Assembly
      </button>
      {hasBasic && (
        <button
          onClick={() => switchEditorMode("basic")}
          aria-pressed={basicVisible && editorMode === "basic"}
          className={`px-3 py-0.5 rounded text-sm ${basicVisible && editorMode === "basic" ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
        >
          BASIC
        </button>
      )}
      <button
        onClick={() => toggleEmulatorPanels()}
        aria-pressed={emulatorVisible}
        className={`px-3 py-0.5 rounded text-sm ${emulatorVisible ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
      >
        Emulator
      </button>
      <button
        onClick={() => toggleDebugPanels()}
        aria-pressed={debugVisible}
        className={`px-3 py-0.5 rounded text-sm ${debugVisible ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
      >
        Debug
      </button>

      {/* Modals */}
      {savePromptOpen && (
        <TextPromptModal
          title="Save Program"
          label="Name"
          // The name on offer is the assembly buffer's; a BASIC program starts without one.
          initialValue={editorMode === "basic" ? "" : (fileName ?? "")}
          placeholder="my-program"
          confirmLabel="Save"
          onConfirm={(name) => {
            // As an agent's save is asked: writing over a program of that name needs a yes.
            if (listSavedSources().includes(name)) setPendingOverwrite(name);
            else reportStorageFailure(saveProgramAs(name), `"${name}"`);
          }}
          onClose={() => setSavePromptOpen(false)}
        />
      )}

      <ConfirmDialog
        isOpen={pendingOverwrite !== null}
        {...replaceSavedSourceQuestion(pendingOverwrite ?? "")}
        variant="danger"
        layer="above-overlays"
        onConfirm={() => {
          if (pendingOverwrite === null) return;
          const result = saveProgramAs(pendingOverwrite);
          reportStorageFailure(result, `"${pendingOverwrite}"`);
          if (result.ok) useToastStore.getState().addToast(`Saved "${pendingOverwrite}".`, "success");
          setPendingOverwrite(null);
        }}
        onCancel={() => setPendingOverwrite(null)}
      />

      {loadModalOpen && (
        <LoadModal
          onLoad={(name) => {
            // A refused file (unknown machine) leaves the modal open to pick another.
            if (openSavedProgram(name) === "unknown-machine") return;
            setLoadModalOpen(false);
          }}
          onClose={() => setLoadModalOpen(false)}
        />
      )}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {exampleModalOpen && (
        <ExampleModal
          examples={exampleList}
          machineName={exampleMachineName}
          onSelect={(exampleSource) => {
            if (editorMode === "basic") {
              replaceBasicSource(exampleSource);
            } else {
              replaceSource(exampleSource, { fileName: null });
            }
            setExampleModalOpen(false);
          }}
          onClose={() => setExampleModalOpen(false)}
        />
      )}
    </div>
  );
}
