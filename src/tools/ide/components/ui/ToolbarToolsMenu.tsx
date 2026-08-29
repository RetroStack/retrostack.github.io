"use client";

import { useState } from "react";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import TextPromptModal from "./TextPromptModal";
import { useDropdown } from "@/tools/ide/hooks/useDropdown";
import { exportActiveProject, pickProjectArchive } from "@/tools/ide/lib/project-transfer";

export default function ToolbarToolsMenu() {
  const { open, setOpen, toggle, ref: menuRef } = useDropdown();
  // Which savestate prompt is up, if any. `window.prompt` blocked the page and
  // could not be styled, and in some embedded contexts is suppressed outright.
  const [prompt, setPrompt] = useState<"save" | "load" | null>(null);

  const itemClass = "flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-text-primary";

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={toggle}
        className={`px-3 py-0.5 rounded text-sm ${
          open ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"
        }`}
      >
        Tools
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 bg-retro-navy/50 border border-retro-grid/50 rounded shadow-lg z-50 min-w-[180px] py-1">
          <a href="/tools/assembly-converter/" target="_blank" onClick={() => setOpen(false)} className={itemClass}>
            Syntax Converter
          </a>
          <a href="/tools/disassembler/" target="_blank" onClick={() => setOpen(false)} className={itemClass}>
            Disassembler
          </a>
          <a href="/tools/tape-converter/" target="_blank" onClick={() => setOpen(false)} className={itemClass}>
            Tape Converter
          </a>
          <a href="/tools/disk-converter/" target="_blank" onClick={() => setOpen(false)} className={itemClass}>
            Disk Converter
          </a>
          <div className="h-px bg-retro-grid/30 my-1" />
          <button
            onClick={() => {
              exportActiveProject();
              setOpen(false);
            }}
            className={itemClass}
          >
            Export Project as ZIP...
          </button>
          <button
            onClick={() => {
              pickProjectArchive();
              setOpen(false);
            }}
            className={itemClass}
          >
            Import Project from ZIP...
          </button>
          <div className="h-px bg-retro-grid/30 my-1" />
          <button
            onClick={() => {
              setPrompt("save");
              setOpen(false);
            }}
            className={itemClass}
          >
            Save State...
          </button>
          <button
            onClick={() => {
              setPrompt("load");
              setOpen(false);
            }}
            className={itemClass}
          >
            Load State...
          </button>
        </div>
      )}

      {prompt && (
        <TextPromptModal
          title={prompt === "save" ? "Save State" : "Load State"}
          label="Slot name"
          // A savestate is namespaced per machine, so the name only has to be
          // unique within one — a plain default is enough.
          initialValue={prompt === "save" ? "state-1" : ""}
          placeholder="state-1"
          confirmLabel={prompt === "save" ? "Save" : "Load"}
          onConfirm={(slotName) =>
            useActionsStore
              .getState()
              .send?.({ type: prompt === "save" ? "saveState" : "loadState", slotName })
          }
          onClose={() => setPrompt(null)}
        />
      )}
    </div>
  );
}
