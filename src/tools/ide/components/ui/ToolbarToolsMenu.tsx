"use client";

import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDropdown } from "@/tools/ide/hooks/useDropdown";
import { exportActiveProject, pickProjectArchive } from "@/tools/ide/lib/project-transfer";

export default function ToolbarToolsMenu() {
  const { open, setOpen, toggle, ref: menuRef } = useDropdown();

  const itemClass = "flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-[#2a2a4a] text-gray-200";

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={toggle}
        className={`px-3 py-0.5 rounded text-sm ${
          open ? "bg-[#4a4a6a] text-white" : "bg-transparent text-gray-400 hover:text-gray-200"
        }`}
      >
        Tools
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 bg-[#1a1a2e] border border-[#2a2a4a] rounded shadow-lg z-50 min-w-[180px] py-1">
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
          <div className="h-px bg-[#2a2a4a] my-1" />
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
          <div className="h-px bg-[#2a2a4a] my-1" />
          <button
            onClick={() => {
              const name = window.prompt("Save state as:", `state-${Date.now()}`);
              if (name?.trim()) {
                useActionsStore.getState().send?.({ type: "saveState", slotName: name.trim() });
              }
              setOpen(false);
            }}
            className={itemClass}
          >
            Save State...
          </button>
          <button
            onClick={() => {
              const name = window.prompt("Load state name:");
              if (name?.trim()) {
                useActionsStore.getState().send?.({ type: "loadState", slotName: name.trim() });
              }
              setOpen(false);
            }}
            className={itemClass}
          >
            Load State...
          </button>
        </div>
      )}
    </div>
  );
}
