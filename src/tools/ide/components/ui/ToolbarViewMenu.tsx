"use client";

import { useState } from "react";

import { useSyncExternalStore } from "react";
import TextPromptModal from "./TextPromptModal";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { PANEL_LABELS, PANEL_CATEGORIES } from "@/tools/ide/lib/default-layout";
import { useDropdown } from "@/tools/ide/hooks/useDropdown";

const subscribeNever = () => () => {};

export default function ToolbarViewMenu() {
  const { open, setOpen, toggle, ref: menuRef } = useDropdown();
  const [layoutPromptOpen, setLayoutPromptOpen] = useState(false);
  const { getVisiblePanelIds, addPanel, resetLayout, configs, activeConfigName, saveConfigAs, loadConfig, deleteConfig } = useLayoutStore();
  // The layout store hydrates from localStorage on the client, so the server render and
  // the hydration pass show no panels and the first client render shows the real list.
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);

  const visibleIds = mounted ? getVisiblePanelIds() : [];

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={toggle}
        className={`px-3 py-0.5 rounded text-sm ${
          open ? "bg-[#4a4a6a] text-white" : "bg-transparent text-gray-400 hover:text-gray-200"
        }`}
      >
        View
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-[#1a1a2e] border border-[#2a2a4a] rounded shadow-lg z-50 min-w-[200px] py-1 max-h-[70vh] overflow-y-auto">
          {PANEL_CATEGORIES.map((cat) => (
            <div key={cat.label}>
              <div className="px-3 py-1 text-[10px] text-gray-500 uppercase tracking-wide">{cat.label}</div>
              {cat.ids.map((id) => {
                const isVisible = visibleIds.includes(id);
                return (
                  <button
                    key={id}
                    onClick={() => {
                      if (!isVisible) addPanel(id);
                      setOpen(false);
                    }}
                    className="flex items-center w-full px-3 py-1 text-left text-sm hover:bg-[#2a2a4a] text-gray-200"
                  >
                    <span className="w-5 text-center text-xs">
                      {isVisible ? "\u2713" : ""}
                    </span>
                    <span>{PANEL_LABELS[id]}</span>
                  </button>
                );
              })}
            </div>
          ))}

          {/* Layouts section */}
          <div className="h-px bg-[#2a2a4a] my-1" />
          <div className="px-3 py-1 text-xs text-gray-500 uppercase tracking-wide">Layouts</div>

          <button
            onClick={() => { loadConfig("Default"); setOpen(false); }}
            className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-[#2a2a4a] text-gray-200"
          >
            <span className="w-5 text-center text-xs">{activeConfigName === null ? "\u2713" : ""}</span>
            <span>Default</span>
          </button>

          {configs.map((cfg) => (
            <button
              key={cfg.name}
              onClick={() => { loadConfig(cfg.name); setOpen(false); }}
              className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-[#2a2a4a] text-gray-200"
            >
              <span className="w-5 text-center text-xs">{activeConfigName === cfg.name ? "\u2713" : ""}</span>
              <span>{cfg.name}</span>
            </button>
          ))}

          <div className="h-px bg-[#2a2a4a] my-1" />
          <button
            onClick={() => {
              setLayoutPromptOpen(true);
              setOpen(false);
            }}
            className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-[#2a2a4a] text-gray-200"
          >
            <span className="w-5" /><span>Save Layout As...</span>
          </button>

          {activeConfigName && (
            <button
              onClick={() => { deleteConfig(activeConfigName); setOpen(false); }}
              className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-[#2a2a4a] text-red-400"
            >
              <span className="w-5" /><span>Delete &ldquo;{activeConfigName}&rdquo;</span>
            </button>
          )}

          <div className="h-px bg-[#2a2a4a] my-1" />
          <button
            onClick={() => { resetLayout(); setOpen(false); }}
            className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-[#2a2a4a] text-gray-200"
          >
            <span className="w-5" /><span>Reset Layout</span>
          </button>
        </div>
      )}

      {layoutPromptOpen && (
        <TextPromptModal
          title="Save Layout"
          label="Layout name"
          placeholder="my-layout"
          confirmLabel="Save"
          onConfirm={saveConfigAs}
          onClose={() => setLayoutPromptOpen(false)}
        />
      )}
    </div>
  );
}
