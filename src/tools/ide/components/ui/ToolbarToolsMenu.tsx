"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { deleteStateQuestion, replaceStateQuestion } from "@/tools/ide/lib/confirm-questions";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import TextPromptModal from "./TextPromptModal";
import { useDropdown } from "@/core/hooks/useDropdown";
import { exportActiveProject, pickProjectArchive } from "@/tools/ide/lib/project-transfer";
import { NewTabLink } from "@/core/components/NewTabLink";

export default function ToolbarToolsMenu() {
  const { isOpen: open, close, toggle, ref: menuRef } = useDropdown<HTMLDivElement>();
  // Which savestate prompt is up, if any. `window.prompt` blocked the page and
  // could not be styled, and in some embedded contexts is suppressed outright.
  const [prompt, setPrompt] = useState<"save" | "load" | "delete" | null>(null);
  /** A slot Save State was given that may hold a state already. */
  const [pendingOverwrite, setPendingOverwrite] = useState<string | null>(null);
  /** The slot Delete State was given, until the question is answered. */
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  /** The slots that hold a state for this machine, once the worker has listed them. */
  const stateSlots = useEmulatorStore((s) => s.stateSlots);

  const send = (type: "saveState" | "loadState" | "deleteState", slotName: string) => useActionsStore.getState().send?.({ type, slotName });

  const itemClass = "flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-text-primary";

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={toggle}
        aria-expanded={open}
        className={`px-3 py-0.5 rounded text-sm ${
          open ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"
        }`}
      >
        Tools
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 bg-retro-navy border border-retro-grid/50 rounded shadow-lg z-50 min-w-[180px] py-1">
          <NewTabLink href="/tools/assembly-converter/" onClick={() => close()} className={itemClass}>
            Assembly Converter
          </NewTabLink>
          <NewTabLink href="/tools/disassembler/" onClick={() => close()} className={itemClass}>
            Disassembler
          </NewTabLink>
          <NewTabLink href="/tools/tape-converter/" onClick={() => close()} className={itemClass}>
            Tape Converter
          </NewTabLink>
          <NewTabLink href="/tools/disk-converter/" onClick={() => close()} className={itemClass}>
            Disk Converter
          </NewTabLink>
          <div className="h-px bg-retro-grid/30 my-1" />
          <button
            onClick={() => {
              exportActiveProject();
              close();
            }}
            className={itemClass}
          >
            Export Project as ZIP...
          </button>
          <button
            onClick={() => {
              pickProjectArchive();
              close();
            }}
            className={itemClass}
          >
            Import Project from ZIP...
          </button>
          <div className="h-px bg-retro-grid/30 my-1" />
          <button
            onClick={() => {
              setPrompt("save");
              close();
            }}
            className={itemClass}
          >
            Save State...
          </button>
          <button
            onClick={() => {
              setPrompt("load");
              close();
            }}
            className={itemClass}
          >
            Load State...
          </button>
          <button
            onClick={() => {
              setPrompt("delete");
              close();
            }}
            className={itemClass}
          >
            Delete State...
          </button>
        </div>
      )}

      {prompt && (
        <TextPromptModal
          title={prompt === "save" ? "Save State" : prompt === "load" ? "Load State" : "Delete State"}
          label="Slot name"
          // A savestate is namespaced per machine, so the name only has to be
          // unique within one — a plain default is enough.
          initialValue={prompt === "save" ? "state-1" : ""}
          placeholder="state-1"
          confirmLabel={prompt === "save" ? "Save" : prompt === "load" ? "Load" : "Delete"}
          // To load, or to delete, is to choose from what was saved; the name was asked for as if it were not known.
          choices={prompt !== "save" && stateSlots !== null ? { label: "Saved states", values: stateSlots, none: "No states are saved for this machine yet." } : undefined}
          onConfirm={(slotName) => {
            if (prompt === "load") return send("loadState", slotName);
            // It cannot be brought back, so it is asked about.
            if (prompt === "delete") return setPendingDelete(slotName);
            // As an agent's save is asked. Until the worker has listed the
            // slots, any of them may hold a state.
            const slots = useEmulatorStore.getState().stateSlots;
            if (slots === null || slots.includes(slotName)) setPendingOverwrite(slotName);
            else send("saveState", slotName);
          }}
          onClose={() => setPrompt(null)}
        />
      )}
      <ConfirmDialog
        isOpen={pendingOverwrite !== null}
        {...replaceStateQuestion(pendingOverwrite ?? "")}
        variant="danger"
        layer="above-overlays"
        onConfirm={() => {
          // The session says "Replaced" when the worker has done it.
          if (pendingOverwrite !== null) send("saveState", pendingOverwrite);
          setPendingOverwrite(null);
        }}
        onCancel={() => setPendingOverwrite(null)}
      />
      <ConfirmDialog
        isOpen={pendingDelete !== null}
        {...deleteStateQuestion(pendingDelete ?? "")}
        variant="danger"
        layer="above-overlays"
        onConfirm={() => {
          // The session says "Deleted" when the worker has done it.
          if (pendingDelete !== null) send("deleteState", pendingDelete);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
