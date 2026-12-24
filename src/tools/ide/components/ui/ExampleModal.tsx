"use client";

import { useState } from "react";
import Modal from "./Modal";
import type { ExampleProgram } from "@/tools/ide/lib/types/machine-config";

interface ExampleModalProps {
  examples: ExampleProgram[];
  machineName: string;
  onSelect: (source: string) => void;
  onClose: () => void;
}

export default function ExampleModal({ examples, machineName, onSelect, onClose }: ExampleModalProps) {
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);

  return (
    <Modal onClose={onClose} title={`${machineName} Examples`} maxWidth={480}>
      {examples.length === 0 ? (
        <p className="text-[13px] text-text-muted">No examples available for this machine.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {examples.map((ex, i) => (
            <div
              key={i}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(Array.isArray(ex.source) ? ex.source.join("\n") : ex.source)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                onSelect(Array.isArray(ex.source) ? ex.source.join("\n") : ex.source);
              }}
              // The preview follows the keyboard as it follows the mouse.
              onFocus={() => setPreviewIdx(i)}
              onBlur={() => setPreviewIdx(null)}
              className={`px-3.5 py-2.5 border border-retro-grid/50 rounded-md cursor-pointer ${
                previewIdx === i ? "bg-retro-grid/30" : "bg-retro-dark hover:bg-retro-grid/30"
              }`}
              onMouseEnter={() => setPreviewIdx(i)}
              onMouseLeave={() => setPreviewIdx(null)}
            >
              <div className="text-sm font-medium text-text-primary">{ex.title}</div>
              {ex.description && (
                <div className="text-xs text-text-muted mt-0.5">{ex.description}</div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Code preview */}
      {previewIdx !== null && examples[previewIdx] && (
        <pre className="mt-3 p-2.5 bg-retro-dark border border-retro-grid/50 rounded-md text-[11px] font-mono text-text-muted overflow-hidden max-h-[140px] leading-[1.4] whitespace-pre">
          {(Array.isArray(examples[previewIdx].source)
            ? examples[previewIdx].source.join("\n")
            : examples[previewIdx].source
          ).split("\n").slice(0, 10).join("\n")}
        </pre>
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
