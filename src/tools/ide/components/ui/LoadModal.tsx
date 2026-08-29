"use client";

import { useState, useCallback } from "react";
import Modal from "./Modal";
import { listSavedSources, deleteSavedSource } from "@/tools/ide/lib/persistence";

interface LoadModalProps {
  onLoad: (name: string) => void;
  onClose: () => void;
}

export default function LoadModal({ onLoad, onClose }: LoadModalProps) {
  const [sources, setSources] = useState<string[]>(() => listSavedSources());

  const handleDelete = useCallback(
    (name: string, e: React.MouseEvent) => {
      e.stopPropagation();
      deleteSavedSource(name);
      setSources(listSavedSources());
    },
    []
  );

  return (
    <Modal onClose={onClose} title="Load Saved Source">
      {sources.length === 0 ? (
        <p className="text-[13px] text-text-muted">No saved sources yet.</p>
      ) : (
        <div className="flex flex-col gap-1">
          {sources.map((name) => (
            <div
              key={name}
              onClick={() => onLoad(name)}
              className="flex items-center justify-between px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded-md cursor-pointer text-sm hover:bg-retro-grid/30"
            >
              <span>{name}</span>
              <button
                onClick={(e) => handleDelete(name, e)}
                className="text-text-muted hover:text-status-error text-[13px] px-1.5 py-0.5"
                title={`Delete "${name}"`}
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
  );
}
