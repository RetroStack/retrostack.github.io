"use client";

import { useState, useCallback } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import {
  useLayoutStore,
  GROUP_ASSEMBLY,
  GROUP_BASIC,
} from "@/tools/ide/store/layout-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import {
  DEBUG_PANEL_IDS,
  ASSEMBLY_PANEL_IDS,
  ASSEMBLY_ONLY_PANEL_IDS,
  BASIC_PANEL_IDS,
  EMULATOR_PANEL_IDS,
  PANEL_IDS,
} from "@/tools/ide/lib/default-layout";
import { ResetIcon } from "./icons/ResetIcon";
import { PowerIcon } from "./icons/PowerIcon";
import { TurboIcon } from "./icons/TurboIcon";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { saveNamedSource, loadNamedSource } from "@/tools/ide/lib/persistence";
import LoadModal from "./LoadModal";
import ExampleModal from "./ExampleModal";
import type { ExampleProgram } from "@/tools/ide/lib/types/machine-config";
import MachineDropdown from "./MachineDropdown";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { encodeShareUrl } from "@/tools/ide/lib/url-share";
import SettingsModal from "./SettingsModal";
import ToolbarToolsMenu from "./ToolbarToolsMenu";
import ToolbarViewMenu from "./ToolbarViewMenu";

import { reportStorageFailure } from "@/tools/ide/lib/storage-report";

import { copyToClipboard } from "@/tools/ide/lib/clipboard";
import TextPromptModal from "./TextPromptModal";
import { loadMachineConfig } from "@/tools/ide/lib/machine-manifest";
registerAllCpus();

export default function Toolbar() {
  const {
    machineId, source, fileName, loadExample, saveFile,
    switchMachine, openNamedSource, replaceSource, replaceBasicSource,
  } = useEditorStore();
  const editorMode = useEditorStore((s) => s.editorMode);
  const setEditorMode = useEditorStore((s) => s.setEditorMode);
  const hasBasic = useEditorStore((s) => s.basicDialect) !== null;
  const { runState } = useEmulatorStore();
  const {
    getVisiblePanelIds,
    toggleDebugPanels,
    toggleEmulatorPanels,
    showPanelGroup,
    hidePanelGroup,
    selectPanel,
    addPanel,
  } = useLayoutStore();
  const { onMachineReset, onPowerToggle, onBuildAndRun, onAssemble } = useActionsStore();
  const { fullSpeed, setFullSpeed } = useDisplayStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [savePromptOpen, setSavePromptOpen] = useState(false);
  const [exampleModalOpen, setExampleModalOpen] = useState(false);
  const [exampleList, setExampleList] = useState<ExampleProgram[]>([]);
  const [exampleMachineName, setExampleMachineName] = useState("");

  const handleExampleClick = useCallback(async () => {
    try {
      const config = await loadMachineConfig(machineId);
      if (!config) throw new Error(`unknown machine ${machineId}`);
      const currentMode = useEditorStore.getState().editorMode;
      const examples = (currentMode === "basic" ? config.basicExamples : config.examples) ?? [];
      if (examples.length === 0) {
        if (currentMode !== "basic") loadExample(machineId);
        return;
      }
      const normalized = examples.map((ex) => ({
        ...ex,
        source: Array.isArray(ex.source) ? ex.source.join("\n") : ex.source,
      }));
      setExampleList(normalized as ExampleProgram[]);
      setExampleMachineName((config.name ?? machineId) + (currentMode === "basic" ? " BASIC" : ""));
      setExampleModalOpen(true);
    } catch {
      if (editorMode !== "basic") loadExample(machineId);
    }
  }, [machineId, editorMode, loadExample]);

  /**
   * Switch the editor between assembly and BASIC.
   *
   * Three things had to happen here and only the first one did.
   *
   * The panel groups were toggled rather than shown, and only when *none* of
   * the group was visible — so with one BASIC panel already open, clicking Basic
   * changed the mode and nothing else. The other mode's panels were never
   * withdrawn, so switching back to Assembly left BASIC Output, BASIC Debug and
   * BASIC Variables sitting in the workspace. And no tab was ever selected, so
   * the editor could be present but behind whatever happened to be on top —
   * clicking Basic landed the user on "BASIC Variables" instead of their source.
   *
   * The editor itself belongs to both modes, so it is added rather than
   * withdrawn, and it is what gets selected either way.
   */
  const switchEditorMode = useCallback(
    (mode: "assembly" | "basic") => {
      if (editorMode !== mode) setEditorMode(mode);

      if (mode === "assembly") {
        showPanelGroup(GROUP_ASSEMBLY, ASSEMBLY_PANEL_IDS);
        hidePanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);
      } else {
        showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);
        hidePanelGroup(GROUP_ASSEMBLY, ASSEMBLY_ONLY_PANEL_IDS);
      }

      addPanel(PANEL_IDS.EDITOR);
      selectPanel(PANEL_IDS.EDITOR);
    },
    [editorMode, setEditorMode, showPanelGroup, hidePanelGroup, addPanel, selectPanel],
  );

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
      <button
        onClick={onPowerToggle ?? undefined}
        className={`w-7 h-7 flex items-center justify-center rounded hover:bg-retro-purple/30 ${isOn ? "text-status-ok" : "text-text-muted"}`}
        title={isOn ? "Power Off" : "Power On"}
        aria-label={isOn ? "Power Off" : "Power On"}
      >
        <PowerIcon />
      </button>
      <button
        onClick={onMachineReset ?? undefined}
        disabled={runState !== "running"}
        className="w-7 h-7 flex items-center justify-center rounded text-text-secondary hover:bg-retro-purple/30 disabled:opacity-30 disabled:hover:bg-transparent"
        title="Machine Reset"
        aria-label="Machine Reset"
      >
        <ResetIcon />
      </button>
      <button
        onClick={() => setFullSpeed(!fullSpeed)}
        className={`w-7 h-7 flex items-center justify-center rounded ${fullSpeed ? "text-status-warn bg-retro-navy/50" : "text-text-muted hover:bg-retro-purple/30"}`}
        title={fullSpeed ? "Full speed (turbo)" : "Normal speed"}
        aria-label={fullSpeed ? "Full speed (turbo)" : "Normal speed"}
      >
        <TurboIcon />
      </button>

      <div className="w-px h-5 bg-retro-grid/50 mx-1" />

      {/* Machine Selector */}
      <MachineDropdown
        value={machineId}
        // switchMachine owns the flush-then-load; setting the three fields individually
        // left the outgoing source in the buffer, which auto-save then wrote under the
        // incoming machine's key.
        onChange={(m) => { switchMachine(m.id, m.cpu, m.defaultSyntax); }}
      />

      <div className="w-px h-5 bg-retro-grid/50 mx-1" />

      {/* Build actions */}
      <button
        onClick={onBuildAndRun ?? undefined}
        className="px-2 py-0.5 bg-status-ok/20 text-status-ok hover:bg-status-ok/30 rounded text-sm border border-status-ok/30"
        title="Build & Run (Ctrl+Shift+B)"
      >
        &#9654; Build &amp; Run
      </button>
      <button
        onClick={onAssemble ?? undefined}
        className="px-2 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm"
        title="Assemble only (Ctrl+B)"
      >
        Assemble
      </button>

      <div className="w-px h-5 bg-retro-grid/50 mx-1" />

      {/* File operations */}
      <button onClick={handleExampleClick} className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm" title="Load example program">
        Example
      </button>
      <button
        onClick={() => setSavePromptOpen(true)}
        className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm"
        title="Save source to browser storage"
      >
        Save
      </button>
      <button onClick={() => setLoadModalOpen(true)} className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm" title="Load saved source">
        Load
      </button>
      <button
        onClick={() => {
          const { source: src, machineId: mid, cpu: c, syntaxVariant: sv } = useEditorStore.getState();
          const url = encodeShareUrl({ source: src, machineId: mid, cpu: c, syntax: sv });
          void copyToClipboard(url, "Share URL copied to clipboard!");
        }}
        className="px-3 py-0.5 bg-transparent text-text-muted hover:text-text-primary rounded text-sm"
        title="Copy shareable URL to clipboard"
      >
        Share
      </button>

      <ToolbarToolsMenu />

      <div className="flex-1" />

      {/* Settings */}
      <button
        onClick={() => setSettingsOpen(true)}
        className="px-2 py-0.5 rounded text-sm text-text-muted hover:text-text-primary hover:bg-retro-purple/30"
        title="Settings"
        aria-label="Settings"
      >
        <svg width={14} height={14} viewBox="0 0 16 16" fill="currentColor">
          <path d="M8 10a2 2 0 100-4 2 2 0 000 4z" />
          <path fillRule="evenodd" d="M6.5 1a.5.5 0 00-.5.5v.7a5.5 5.5 0 00-1.7.7l-.5-.5a.5.5 0 00-.7 0l-1.1 1.1a.5.5 0 000 .7l.5.5A5.5 5.5 0 001.8 6.5H1a.5.5 0 00-.5.5v1.5a.5.5 0 00.5.5h.7a5.5 5.5 0 00.7 1.7l-.5.5a.5.5 0 000 .7l1.1 1.1a.5.5 0 00.7 0l.5-.5a5.5 5.5 0 001.7.7v.7a.5.5 0 00.5.5h1.5a.5.5 0 00.5-.5v-.7a5.5 5.5 0 001.7-.7l.5.5a.5.5 0 00.7 0l1.1-1.1a.5.5 0 000-.7l-.5-.5a5.5 5.5 0 00.7-1.7h.7a.5.5 0 00.5-.5V7a.5.5 0 00-.5-.5h-.7a5.5 5.5 0 00-.7-1.7l.5-.5a.5.5 0 000-.7L12.1 2.5a.5.5 0 00-.7 0l-.5.5a5.5 5.5 0 00-1.7-.7v-.7A.5.5 0 008.5 1h-2zM8 12a4 4 0 100-8 4 4 0 000 8z" clipRule="evenodd" />
        </svg>
      </button>

      <ToolbarViewMenu />

      {/* Panel Toggle Buttons */}
      <button
        onClick={() => switchEditorMode("assembly")}
        className={`px-3 py-0.5 rounded text-sm ${assemblyVisible && editorMode === "assembly" ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
      >
        Assembly
      </button>
      {hasBasic && (
        <button
          onClick={() => switchEditorMode("basic")}
          className={`px-3 py-0.5 rounded text-sm ${basicVisible && editorMode === "basic" ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
        >
          Basic
        </button>
      )}
      <button
        onClick={() => toggleEmulatorPanels()}
        className={`px-3 py-0.5 rounded text-sm ${emulatorVisible ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
      >
        Emulator
      </button>
      <button
        onClick={() => toggleDebugPanels()}
        className={`px-3 py-0.5 rounded text-sm ${debugVisible ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"}`}
      >
        Debug
      </button>

      {/* Modals */}
      {savePromptOpen && (
        <TextPromptModal
          title="Save Source"
          label="Name"
          initialValue={fileName ?? ""}
          placeholder="my-program"
          confirmLabel="Save"
          onConfirm={(name) => {
            // Only mark the buffer saved if the write actually landed — saveFile
            // clears `dirty`, which would otherwise tell the user their work is
            // safe when it is not.
            const result = saveNamedSource(name, source, machineId);
            reportStorageFailure(result, `"${name}"`);
            if (result.ok) saveFile(name);
          }}
          onClose={() => setSavePromptOpen(false)}
        />
      )}

      {loadModalOpen && (
        <LoadModal
          onLoad={(name) => {
            const data = loadNamedSource(name);
            // One action so machineId and source can never be applied in separate
            // renders — and so the outgoing buffer is flushed first.
            // A refused file (unknown machine) leaves the modal open to pick another.
            if (data && !openNamedSource(name, data.source, data.machineId)) return;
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
