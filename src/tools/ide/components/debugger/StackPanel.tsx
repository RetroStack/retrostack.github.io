"use client";

import { useState } from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import { wordFrom } from "@/tools/ide/lib/debugger-views";

export default function StackPanel() {
  const { stackData, cpuEndianness } = useDebuggerStore();
  const [wordView, setWordView] = useState(true);

  if (stackData.length === 0) {
    return <div className="p-2 text-xs text-text-muted italic">No stack data</div>;
  }

  return (
    <div className="h-full flex flex-col">
      {/* View toggle */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-retro-grid/50 shrink-0">
        <button
          onClick={() => setWordView(false)}
          aria-pressed={!wordView}
          className={`px-1.5 py-0.5 text-[10px] rounded ${!wordView ? "bg-retro-grid/50 text-white" : "text-text-muted hover:text-text-secondary"}`}
        >
          Bytes
        </button>
        <button
          onClick={() => setWordView(true)}
          aria-pressed={wordView}
          className={`px-1.5 py-0.5 text-[10px] rounded ${wordView ? "bg-retro-grid/50 text-white" : "text-text-muted hover:text-text-secondary"}`}
        >
          Words
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto font-mono text-[10px] leading-4 p-2">
        {wordView ? (
          // 16-bit word view
          Array.from({ length: Math.floor(stackData.length / 2) }, (_, i) => {
            const idx = i * 2;
            const lo = stackData[idx];
            const hi = stackData[idx + 1];
            if (!lo || !hi) return null;
            const word = wordFrom(lo.value, hi.value, cpuEndianness);
            return (
              <div key={lo.address} className="flex gap-2">
                <span className="text-status-info">{hexWord(lo.address)}</span>
                <span className={idx === 0 ? "text-status-warn" : "text-text-secondary"}>
                  {hexWord(word)}
                </span>
                {idx === 0 && <span className="text-text-muted">← top</span>}
              </div>
            );
          })
        ) : (
          // Byte view (original)
          stackData.map((entry, i) => (
            <div key={entry.address} className="flex gap-2">
              <span className="text-status-info">{hexWord(entry.address)}</span>
              <span className={i === 0 ? "text-status-warn" : "text-text-secondary"}>
                {hexByte(entry.value)}
              </span>
              {i === 0 && <span className="text-text-muted">← top</span>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
