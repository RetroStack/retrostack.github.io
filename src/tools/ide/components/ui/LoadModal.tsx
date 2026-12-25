"use client";

import { useState, useCallback } from "react";
import Modal from "./Modal";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { deleteSavedSourceQuestion } from "@/tools/ide/lib/confirm-questions";
import { listSavedSources, deleteSavedSource } from "@/tools/ide/lib/persistence";
import { useToastStore } from "@/tools/ide/store/toast-store";

/** Escape belongs to the question while one is open over the list. */
const keepOpen = () => {};

interface LoadModalProps {
  onLoad: (name: string) => void;
  onClose: () => void;
}

export default function LoadModal({ onLoad, onClose }: LoadModalProps) {
  const [sources, setSources] = useState<string[]>(() => listSavedSources());

  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const confirmDelete = useCallback(() => {
    if (pendingDelete === null) return;
    const result = deleteSavedSource(pendingDelete);
    const { addToast } = useToastStore.getState();
    if (result.ok) addToast(`Deleted "${pendingDelete}".`, "success");
    else addToast(`"${pendingDelete}" could not be deleted. ${result.message}`, "error");
    setPendingDelete(null);
    setSources(listSavedSources());
  }, [pendingDelete]);

  return (
    <>
    <Modal onClose={pendingDelete === null ? onClose : keepOpen} title="Load Saved Program">
      {sources.length === 0 ? (
        <p className="text-[13px] text-text-muted">No saved programs yet.</p>
      ) : (
        <div className="flex flex-col gap-1">
          {sources.map((name) => (
            <div
              key={name}
              role="button"
              tabIndex={0}
              aria-label={`Load "${name}"`}
              onClick={() => onLoad(name)}
              onKeyDown={(e) => {
                // The row's own key only: its delete button has Enter and Space for itself.
                if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                e.preventDefault();
                onLoad(name);
              }}
              className="flex items-center justify-between px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded-md cursor-pointer text-sm hover:bg-retro-grid/30"
            >
              <span>{name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setPendingDelete(name);
                }}
                className="text-text-muted hover:text-status-error text-[13px] px-1.5 py-0.5"
                title={`Delete "${name}"`}
                aria-label={`Delete "${name}"`}
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="text-right mt-4">
        <button
          onClick={onClose}
          className="px-4 py-1.5 bg-retro-grid/30 border border-retro-grid/50 rounded text-sm text-text-secondary hover:bg-retro-grid/50"
        >
          Cancel
        </button>
      </div>
    </Modal>
    <ConfirmDialog
      isOpen={pendingDelete !== null}
      {...deleteSavedSourceQuestion(pendingDelete ?? "")}
      variant="danger"
      layer="above-overlays"
      onConfirm={confirmDelete}
      onCancel={() => setPendingDelete(null)}
    />
    </>
  );
}
