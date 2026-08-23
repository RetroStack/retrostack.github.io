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
        <p className="text-[13px] text-gray-500">No examples available for this machine.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {examples.map((ex, i) => (
            <div
              key={i}
              onClick={() => onSelect(Array.isArray(ex.source) ? ex.source.join("\n") : ex.source)}
              className={`px-3.5 py-2.5 border border-[#2a2a4a] rounded-md cursor-pointer ${
                previewIdx === i ? "bg-[#2a2a4a]" : "bg-[#0a0a1a] hover:bg-[#2a2a4a]"
              }`}
              onMouseEnter={() => setPreviewIdx(i)}
              onMouseLeave={() => setPreviewIdx(null)}
            >
              <div className="text-sm font-medium text-gray-200">{ex.title}</div>
              {ex.description && (
                <div className="text-xs text-gray-500 mt-0.5">{ex.description}</div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Code preview */}
      {previewIdx !== null && examples[previewIdx] && (
        <pre className="mt-3 p-2.5 bg-[#0a0a1a] border border-[#2a2a4a] rounded-md text-[11px] font-mono text-gray-500 overflow-hidden max-h-[140px] leading-[1.4] whitespace-pre">
          {(Array.isArray(examples[previewIdx].source)
            ? examples[previewIdx].source.join("\n")
            : examples[previewIdx].source
          ).split("\n").slice(0, 10).join("\n")}
        </pre>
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
