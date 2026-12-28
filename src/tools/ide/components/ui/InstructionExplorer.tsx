"use client";

import { useState, useMemo } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { getCpu, hasCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { findInstructions, getInstructionDocs } from "@/tools/ide/lib/instruction-docs";

registerAllCpus();

export default function InstructionExplorer() {
  const cpu = useEditorStore((s) => s.cpu);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const docs = useMemo(() => getInstructionDocs(cpu), [cpu]);
  const filtered = useMemo(() => findInstructions(docs, search), [search, docs]);

  const selectedDoc = selected ? docs[selected] : null;

  return (
    <div className="h-full flex flex-col bg-retro-navy/50 overflow-hidden">
      {/* Search */}
      <div className="px-2 py-1 border-b border-retro-grid/50 shrink-0">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search instructions..."
          className="w-full bg-retro-dark text-text-primary text-xs px-2 py-1 rounded border border-retro-grid/50 outline-none focus:border-retro-cyan"
        />
      </div>

      <div className="flex-1 min-h-0 flex">
        {/* Instruction list */}
        <div className="w-24 border-r border-retro-grid/50 overflow-y-auto shrink-0">
          {filtered.map((m) => (
            <button
              key={m}
              onClick={() => setSelected(m)}
              aria-pressed={selected === m}
              className={`w-full text-left px-2 py-0.5 text-xs font-mono ${
                selected === m ? "bg-status-info/20 text-status-info" : "text-text-muted hover:bg-retro-grid/30"
              }`}
            >
              {m}
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-2 py-2 text-[10px] text-text-muted italic">No matches</div>
          )}
        </div>

        {/* Detail view */}
        <div className="flex-1 overflow-y-auto p-3">
          {selectedDoc ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-bold text-retro-cyan">{selectedDoc.mnemonic}</h3>
                <p className="text-xs text-text-secondary mt-1">{selectedDoc.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div>
                  <span className="text-text-muted">Syntax</span>
                  <div className="text-text-primary font-mono mt-0.5">{selectedDoc.syntax}</div>
                </div>
                {selectedDoc.flags && (
                  <div>
                    <span className="text-text-muted">Flags</span>
                    <div className="text-text-primary font-mono mt-0.5">{selectedDoc.flags}</div>
                  </div>
                )}
                {selectedDoc.cycles && (
                  <div>
                    <span className="text-text-muted">Cycles</span>
                    <div className="text-text-primary font-mono mt-0.5">{selectedDoc.cycles}</div>
                  </div>
                )}
                {selectedDoc.bytes && (
                  <div>
                    <span className="text-text-muted">Bytes</span>
                    <div className="text-text-primary font-mono mt-0.5">{selectedDoc.bytes}</div>
                  </div>
                )}
              </div>
              {selectedDoc.example && (
                <div>
                  <span className="text-[10px] text-text-muted">Example</span>
                  <pre className="text-[10px] text-status-ok font-mono mt-0.5 bg-retro-dark p-2 rounded">
                    {selectedDoc.example}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-text-muted italic">
              Select an instruction to see details
            </div>
          )}
        </div>
      </div>

      {/* CPU indicator */}
      <div className="px-2 py-0.5 border-t border-retro-grid/50 text-[9px] text-text-muted shrink-0">
        {hasCpu(cpu) ? getCpu(cpu).name : cpu} — {Object.keys(docs).length} instructions
      </div>
    </div>
  );
}
