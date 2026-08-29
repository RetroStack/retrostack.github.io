"use client";

import { useState, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { hexWord } from "@/tools/ide/lib/hex";

/**
 * Instruction Cycle Profiler — shows which addresses consume the most CPU cycles.
 * Built from the execution log data (accumulates cycle counts per address).
 */
/** Fixed list, so it lives outside the component. */
const TOP_N_OPTIONS = [
  { value: 10, label: "10" },
  { value: 20, label: "20" },
  { value: 50, label: "50" },
];

export default function ProfilerPanel() {
  const executionLog = useDebuggerStore((s) => s.executionLog);
  const executionLogEnabled = useDebuggerStore((s) => s.executionLogEnabled);
  const setExecutionLogEnabled = useDebuggerStore((s) => s.setExecutionLogEnabled);
  const [topN, setTopN] = useState(20);

  // Accumulate cycles per address from execution log
  const profile = useMemo(() => {
    const map = new Map<number, { address: number; cycles: number; count: number; mnemonic: string; operands: string }>();
    let totalCycles = 0;

    for (let i = 0; i < executionLog.length; i++) {
      const entry = executionLog[i];
      // Compute cycles for this instruction (delta from previous)
      const prevCycle = i > 0 ? executionLog[i - 1].cycle : entry.cycle;
      const delta = entry.cycle - prevCycle;
      const cycles = delta > 0 ? delta : 4; // fallback to 4 if first entry

      const existing = map.get(entry.address);
      if (existing) {
        existing.cycles += cycles;
        existing.count++;
      } else {
        map.set(entry.address, { address: entry.address, cycles, count: 1, mnemonic: entry.mnemonic, operands: entry.operands });
      }
      totalCycles += cycles;
    }

    // Sort by cycles descending
    const sorted = [...map.values()].sort((a, b) => b.cycles - a.cycles).slice(0, topN);
    return { entries: sorted, totalCycles };
  }, [executionLog, topN]);

  if (!executionLogEnabled) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-text-muted text-xs">
        <p>Enable execution logging to use the profiler</p>
        <button
          onClick={() => setExecutionLogEnabled(true)}
          className="px-3 py-1.5 bg-retro-cyan/20 text-text-primary rounded text-xs hover:bg-retro-cyan/30"
        >
          Enable
        </button>
      </div>
    );
  }

  if (executionLog.length === 0) {
    return (
      <div className="p-3 text-xs text-text-muted italic">
        Run or step to collect profiling data
      </div>
    );
  }

  const maxCycles = profile.entries[0]?.cycles ?? 1;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-retro-grid/50 shrink-0 text-[10px]">
        <span className="text-text-muted">Top</span>
        <SingleSelectDropdown
          value={topN}
          onChange={setTopN}
          options={TOP_N_OPTIONS}
          numericSort
          ariaLabel="How many addresses to show"
          className="w-20"
        />
        <span className="text-text-muted">hottest addresses</span>
        <div className="flex-1" />
        <span className="text-text-muted">{profile.totalCycles} total cycles</span>
      </div>

      {/* Profile entries */}
      <div className="flex-1 min-h-0 overflow-auto px-2 py-1">
        {profile.entries.map((entry) => {
          const pct = profile.totalCycles > 0 ? (entry.cycles / profile.totalCycles) * 100 : 0;
          const barWidth = (entry.cycles / maxCycles) * 100;
          return (
            <div key={entry.address} className="flex items-center gap-1 py-0.5 font-mono text-[10px] group hover:bg-retro-grid/30 rounded px-1">
              {/* Address */}
              <span className="text-status-info w-10 shrink-0 text-right">{hexWord(entry.address)}</span>
              {/* Instruction */}
              <span className="text-retro-cyan w-8 shrink-0">{entry.mnemonic}</span>
              <span className="text-text-muted w-16 shrink-0 truncate">{entry.operands}</span>
              {/* Bar */}
              <div className="flex-1 h-2 bg-retro-navy/50 rounded overflow-hidden">
                <div
                  className="h-full bg-status-warn/60 rounded"
                  style={{ width: `${barWidth}%` }}
                />
              </div>
              {/* Stats */}
              <span className="text-status-warn w-12 text-right shrink-0">{entry.cycles}</span>
              <span className="text-text-muted w-10 text-right shrink-0">{pct.toFixed(1)}%</span>
              <span className="text-text-muted w-8 text-right shrink-0">×{entry.count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
