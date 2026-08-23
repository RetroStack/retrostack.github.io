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
      <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500 text-xs">
        <p>Enable execution logging to see bus activity</p>
        <button
          onClick={() => setExecutionLogEnabled(true)}
          className="px-3 py-1.5 bg-[#3a5a7a] text-gray-200 rounded text-xs hover:bg-[#4a6a8a]"
        >
          Enable
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-2 py-1 border-b border-[#2a2a4a] text-[10px] text-gray-500 shrink-0">
        Memory writes ({transactions.length} transactions)
      </div>
      <div className="flex-1 min-h-0 overflow-auto font-mono text-[10px] leading-4 px-2 py-1">
        {transactions.length === 0 ? (
          <div className="text-gray-500 italic">No bus activity yet</div>
        ) : (
          transactions.map((tx, i) => (
            <div key={i} className="flex gap-1 text-gray-300 hover:bg-[#2a2a4a] rounded px-1">
              <span className="text-gray-600 w-8 text-right shrink-0">+{tx.cycle}</span>
              <span className="text-red-400 w-3 shrink-0">W</span>
              <span className="text-blue-400 w-10 shrink-0">{hexWord(tx.address)}</span>
              <span className="text-amber-400 w-5 shrink-0">{hexByte(tx.from)}</span>
              <span className="text-gray-600">&rarr;</span>
              <span className="text-green-400 w-5 shrink-0">{hexByte(tx.value)}</span>
              <span className="text-gray-600 flex-1 text-right">@{hexWord(tx.pc)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
