"use client";

import { useState } from "react";

import { useSyncExternalStore } from "react";
import TextPromptModal from "./TextPromptModal";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { deleteLayoutQuestion, replaceLayoutQuestion, RESET_LAYOUT_QUESTION } from "@/tools/ide/lib/confirm-questions";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { PANEL_LABELS, PANEL_CATEGORIES } from "@/tools/ide/lib/default-layout";
import { useDropdown } from "@/core/hooks/useDropdown";

const subscribeNever = () => () => {};

export default function ToolbarViewMenu() {
  const { isOpen: open, close, toggle, ref: menuRef } = useDropdown<HTMLDivElement>();
  const [layoutPromptOpen, setLayoutPromptOpen] = useState(false);
  /** What a menu item asked to throw away or write over, until the question is answered. */
  const [pending, setPending] = useState<{ op: "delete" | "replace"; name: string } | { op: "reset" } | null>(null);
  const toast = (message: string) => useToastStore.getState().addToast(message, "success");

  const confirmPending = () => {
    if (!pending) return;
    if (pending.op === "reset") {
      resetLayout();
      toast("Layout reset.");
    } else if (pending.op === "delete") {
      deleteConfig(pending.name);
      toast(`Deleted "${pending.name}".`);
    } else if (saveConfigAs(pending.name)) {
      toast(`Saved the layout "${pending.name}".`);
    }
    setPending(null);
  };
  const { getVisiblePanelIds, addPanel, resetLayout, configs, activeConfigName, saveConfigAs, loadConfig, deleteConfig } = useLayoutStore();
  // The layout store hydrates from localStorage on the client, so the server render and
  // the hydration pass show no panels and the first client render shows the real list.
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);

  const visibleIds = mounted ? getVisiblePanelIds() : [];

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={toggle}
        aria-expanded={open}
        className={`px-3 py-0.5 rounded text-sm ${
          open ? "bg-retro-grid text-white" : "bg-transparent text-text-muted hover:text-text-primary"
        }`}
      >
        View
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-retro-navy border border-retro-grid/50 rounded shadow-lg z-50 min-w-[200px] py-1 max-h-[70vh] overflow-y-auto">
          {PANEL_CATEGORIES.map((cat) => (
            <div key={cat.label}>
              <div className="px-3 py-1 text-[10px] text-text-muted uppercase tracking-wide">{cat.label}</div>
              {cat.ids.map((id) => {
                const isVisible = visibleIds.includes(id);
                return (
                  <button
                    key={id}
                    onClick={() => {
                      if (!isVisible) addPanel(id);
                      close();
                    }}
                    className="flex items-center w-full px-3 py-1 text-left text-sm hover:bg-retro-grid/30 text-text-primary"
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
          <div className="h-px bg-retro-grid/30 my-1" />
          <div className="px-3 py-1 text-xs text-text-muted uppercase tracking-wide">Layouts</div>

          {/* Default is the reset under another name, so it asks what Reset Layout asks. */}
          <button
            onClick={() => { setPending({ op: "reset" }); close(); }}
            className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-text-primary"
          >
            <span className="w-5 text-center text-xs">{activeConfigName === null ? "\u2713" : ""}</span>
            <span>Default</span>
          </button>

          {configs.map((cfg) => (
            <button
              key={cfg.name}
              onClick={() => { loadConfig(cfg.name); close(); }}
              className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-text-primary"
            >
              <span className="w-5 text-center text-xs">{activeConfigName === cfg.name ? "\u2713" : ""}</span>
              <span>{cfg.name}</span>
            </button>
          ))}

          <div className="h-px bg-retro-grid/30 my-1" />
          <button
            onClick={() => {
              setLayoutPromptOpen(true);
              close();
            }}
            className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-text-primary"
          >
            <span className="w-5" /><span>Save Layout As...</span>
          </button>

          {activeConfigName && (
            <button
              onClick={() => { setPending({ op: "delete", name: activeConfigName }); close(); }}
              className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-status-error"
            >
              <span className="w-5" /><span>Delete &ldquo;{activeConfigName}&rdquo;</span>
            </button>
          )}

          <div className="h-px bg-retro-grid/30 my-1" />
          <button
            onClick={() => { setPending({ op: "reset" }); close(); }}
            className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-text-primary"
          >
            <span className="w-5" /><span>Reset Layout</span>
          </button>

          {/* The sheet opened on "?" alone: a key nobody is told of, and one a touch screen does not have. */}
          <div className="h-px bg-retro-grid/30 my-1" />
          <button
            onClick={() => {
              useActionsStore.getState().onShowShortcuts?.();
              close();
            }}
            className="flex items-center w-full px-3 py-1.5 text-left text-sm hover:bg-retro-grid/30 text-text-primary"
          >
            <span className="w-5" />
            <span className="flex-1">Keyboard Shortcuts</span>
            <span className="text-xs text-text-muted">?</span>
          </button>
        </div>
      )}

      {layoutPromptOpen && (
        <TextPromptModal
          title="Save Layout"
          label="Layout name"
          placeholder="my-layout"
          confirmLabel="Save"
          onConfirm={(name) => {
            // As an agent's save is asked: writing over a layout of that name needs a yes.
            if (configs.some((c) => c.name === name)) setPending({ op: "replace", name });
            else saveConfigAs(name);
          }}
          onClose={() => setLayoutPromptOpen(false)}
        />
      )}
      <ConfirmDialog
        isOpen={pending !== null}
        {...(pending === null || pending.op === "reset"
          ? RESET_LAYOUT_QUESTION
          : pending.op === "delete"
            ? deleteLayoutQuestion(pending.name)
            : replaceLayoutQuestion(pending.name))}
        variant="danger"
        layer="above-overlays"
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
