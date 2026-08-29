"use client";

import { useMemo } from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { hexWord, hexByte } from "@/tools/ide/lib/hex";

/**
 * Bus Transaction Tracer — shows memory read/write activity from the execution log.
 * Reconstructed from the execution log's memory write entries.
 */
export default function BusTracerPanel() {
  const executionLog = useDebuggerStore((s) => s.executionLog);
  const executionLogEnabled = useDebuggerStore((s) => s.executionLogEnabled);
  const setExecutionLogEnabled = useDebuggerStore((s) => s.setExecutionLogEnabled);

  // Extract bus transactions from execution log
  const transactions = useMemo(() => {
    const txns: { cycle: number; type: "W"; address: number; from: number; value: number; pc: number }[] = [];
    for (const entry of executionLog) {
      for (const w of entry.memWrites ?? []) {
        txns.push({ cycle: entry.cycle, type: "W", address: w.address, from: w.from, value: w.value, pc: entry.address });
      }
    }
    return txns.slice(-200); // last 200 transactions
  }, [executionLog]);

  if (!executionLogEnabled) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-text-muted text-xs">
        <p>Enable execution logging to see bus activity</p>
        <button
          onClick={() => setExecutionLogEnabled(true)}
          className="px-3 py-1.5 bg-retro-cyan/20 text-text-primary rounded text-xs hover:bg-retro-cyan/30"
        >
          Enable
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-2 py-1 border-b border-retro-grid/50 text-[10px] text-text-muted shrink-0">
        Memory writes ({transactions.length} transactions)
      </div>
      <div className="flex-1 min-h-0 overflow-auto font-mono text-[10px] leading-4 px-2 py-1">
        {transactions.length === 0 ? (
          <div className="text-text-muted italic">No bus activity yet</div>
        ) : (
          transactions.map((tx, i) => (
            <div key={i} className="flex gap-1 text-text-secondary hover:bg-retro-grid/30 rounded px-1">
              <span className="text-text-muted w-8 text-right shrink-0">+{tx.cycle}</span>
              <span className="text-status-error w-3 shrink-0">W</span>
              <span className="text-status-info w-10 shrink-0">{hexWord(tx.address)}</span>
              <span className="text-status-warn w-5 shrink-0">{hexByte(tx.from)}</span>
              <span className="text-text-muted">&rarr;</span>
              <span className="text-status-ok w-5 shrink-0">{hexByte(tx.value)}</span>
              <span className="text-text-muted flex-1 text-right">@{hexWord(tx.pc)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
