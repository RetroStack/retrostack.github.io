"use client";

import { useState, useMemo } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { getCpu, hasCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { InstructionDoc } from "@/tools/ide/lib/types/cpu-definition";

registerAllCpus();

/**
 * Instruction documentation for a CPU, from its own definition.
 *
 * This used to require() a separate docs module and pick from a hand-written map of five
 * keys. That module never exported i8085Instructions, so the map's entry for it was
 * undefined and the 8085 tab came up empty; and the map had no m6510 key at all, so the
 * C64's did too. Both CPUs have always carried docs on their CpuDefinition.
 */
function getInstructionDocs(cpuId: string): Record<string, InstructionDoc> {
  return hasCpu(cpuId) ? getCpu(cpuId).instructionDocs : {};
}

export default function InstructionExplorer() {
  const cpu = useEditorStore((s) => s.cpu);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const docs = useMemo(() => getInstructionDocs(cpu), [cpu]);
  const allMnemonics = useMemo(() => Object.keys(docs).sort(), [docs]);

  const filtered = useMemo(() => {
    if (!search) return allMnemonics;
    const q = search.toLowerCase();
    return allMnemonics.filter((m) =>
      m.toLowerCase().includes(q) ||
      docs[m].description.toLowerCase().includes(q)
    );
  }, [allMnemonics, search, docs]);

  const selectedDoc = selected ? docs[selected] : null;

  return (
    <div className="h-full flex flex-col bg-[#1a1a2e] overflow-hidden">
      {/* Search */}
      <div className="px-2 py-1 border-b border-[#2a2a4a] shrink-0">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search instructions..."
          className="w-full bg-[#0a0a1a] text-gray-200 text-xs px-2 py-1 rounded border border-[#3a3a5a] outline-none focus:border-blue-500"
        />
      </div>

      <div className="flex-1 min-h-0 flex">
        {/* Instruction list */}
        <div className="w-24 border-r border-[#2a2a4a] overflow-y-auto shrink-0">
          {filtered.map((m) => (
            <button
              key={m}
              onClick={() => setSelected(m)}
              className={`w-full text-left px-2 py-0.5 text-xs font-mono ${
                selected === m ? "bg-blue-900/40 text-blue-200" : "text-gray-400 hover:bg-[#2a2a4a]"
              }`}
            >
              {m}
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-2 py-2 text-[10px] text-gray-600 italic">No matches</div>
          )}
        </div>

        {/* Detail view */}
        <div className="flex-1 overflow-y-auto p-3">
          {selectedDoc ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-bold text-cyan-300">{selectedDoc.mnemonic}</h3>
                <p className="text-xs text-gray-300 mt-1">{selectedDoc.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div>
                  <span className="text-gray-500">Syntax</span>
                  <div className="text-gray-200 font-mono mt-0.5">{selectedDoc.syntax}</div>
                </div>
                {selectedDoc.flags && (
                  <div>
                    <span className="text-gray-500">Flags</span>
                    <div className="text-gray-200 font-mono mt-0.5">{selectedDoc.flags}</div>
                  </div>
                )}
                {selectedDoc.cycles && (
                  <div>
                    <span className="text-gray-500">Cycles</span>
                    <div className="text-gray-200 font-mono mt-0.5">{selectedDoc.cycles}</div>
                  </div>
                )}
                {selectedDoc.bytes && (
                  <div>
                    <span className="text-gray-500">Bytes</span>
                    <div className="text-gray-200 font-mono mt-0.5">{selectedDoc.bytes}</div>
                  </div>
                )}
              </div>
              {selectedDoc.example && (
                <div>
                  <span className="text-[10px] text-gray-500">Example</span>
                  <pre className="text-[10px] text-green-300 font-mono mt-0.5 bg-[#0a0a1a] p-2 rounded">
                    {selectedDoc.example}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-gray-500 italic">
              Select an instruction to see details
            </div>
          )}
        </div>
      </div>

      {/* CPU indicator */}
      <div className="px-2 py-0.5 border-t border-[#2a2a4a] text-[9px] text-gray-600 shrink-0">
        {hasCpu(cpu) ? getCpu(cpu).name : cpu} — {allMnemonics.length} instructions
      </div>
    </div>
  );
}
