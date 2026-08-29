"use client";

import { useEffect } from "react";
import Modal from "./Modal";

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

const shortcuts = [
  { category: "Editing", items: [
    { keys: "Ctrl+B", action: "Assemble / Compile BASIC" },
    { keys: "Ctrl+Shift+B", action: "Build & Run" },
    { keys: "Ctrl+Shift+S", action: "Download source file" },
    { keys: "Ctrl+Shift+E", action: "Download binary" },
  ]},
  { category: "Execution", items: [
    { keys: "F5", action: "Run / Pause" },
    { keys: "F10", action: "Step Over" },
    { keys: "F11", action: "Step Into" },
    { keys: "Shift+F11", action: "Step Out" },
  ]},
  { category: "General", items: [
    { keys: "?", action: "Show this help" },
  ]},
];

export default function KeyboardShortcutsModal({ onClose }: KeyboardShortcutsModalProps) {
  // Also close on "?" key (in addition to Escape handled by Modal)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "?") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <Modal onClose={onClose} title="Keyboard Shortcuts" maxWidth={420}>
      {shortcuts.map((group) => (
        <div key={group.category} className="mb-4">
          <div className="text-[11px] text-text-muted uppercase tracking-wider mb-1.5">
            {group.category}
          </div>
          {group.items.map((item) => (
            <div key={item.keys} className="flex justify-between items-center py-1">
              <span className="text-[13px] text-text-secondary">{item.action}</span>
              <kbd className="bg-retro-grid/30 border border-retro-grid/50 rounded px-2 py-0.5 text-xs font-mono text-text-muted">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      ))}

      <div className="text-right mt-4">
        <button
          onClick={onClose}
          className="px-4 py-1.5 bg-retro-grid/30 border border-retro-grid/50 rounded text-sm text-text-secondary hover:bg-retro-grid/50"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
