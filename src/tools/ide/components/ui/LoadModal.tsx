"use client";

import { useState, useEffect, useCallback } from "react";
import Modal from "./Modal";
import { listSavedSources, deleteSavedSource } from "@/tools/ide/lib/persistence";

interface LoadModalProps {
  onLoad: (name: string) => void;
  onClose: () => void;
}

export default function LoadModal({ onLoad, onClose }: LoadModalProps) {
  const [sources, setSources] = useState<string[]>([]);

  useEffect(() => {
    setSources(listSavedSources());
  }, []);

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
        <p className="text-[13px] text-gray-500">No saved sources yet.</p>
      ) : (
        <div className="flex flex-col gap-1">
          {sources.map((name) => (
            <div
              key={name}
              onClick={() => onLoad(name)}
              className="flex items-center justify-between px-3 py-2 bg-[#0a0a1a] border border-[#2a2a4a] rounded-md cursor-pointer text-sm hover:bg-[#2a2a4a]"
            >
              <span>{name}</span>
              <button
                onClick={(e) => handleDelete(name, e)}
                className="text-gray-600 hover:text-red-400 text-[13px] px-1.5 py-0.5"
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
          className="px-4 py-1.5 bg-[#2a2a4a] border border-[#3a3a5a] rounded text-sm text-gray-300 hover:bg-[#3a3a5a]"
        >
          Cancel
        </button>
      </div>
    </Modal>
  );
}
