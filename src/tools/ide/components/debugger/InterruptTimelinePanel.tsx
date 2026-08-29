"use client";

import { useMemo } from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { hexWord } from "@/tools/ide/lib/hex";

/**
 * Interrupt Timeline — shows interrupt-related events from the execution log.
 * Detects RST/INT/NMI instructions and shows them on a timeline.
 */

const INTERRUPT_MNEMONICS = new Set(["RST", "RETI", "RETN", "RTI", "INT", "NMI", "EI", "DI", "IM", "SIM", "RIM", "CLI", "SEI", "WAI", "SWI"]);

export default function InterruptTimelinePanel() {
  const executionLog = useDebuggerStore((s) => s.executionLog);
  const executionLogEnabled = useDebuggerStore((s) => s.executionLogEnabled);
  const setExecutionLogEnabled = useDebuggerStore((s) => s.setExecutionLogEnabled);

  const events = useMemo(() => {
    return executionLog
      .filter((e) => INTERRUPT_MNEMONICS.has(e.mnemonic.toUpperCase()))
      .slice(-100);
  }, [executionLog]);

  if (!executionLogEnabled) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-text-muted text-xs">
        <p>Enable execution logging to track interrupts</p>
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
        Interrupt events ({events.length})
      </div>
      <div className="flex-1 min-h-0 overflow-auto font-mono text-[10px] leading-4 px-2 py-1">
        {events.length === 0 ? (
          <div className="text-text-muted italic">No interrupt events detected</div>
        ) : (
          events.map((event, i) => (
            <div key={i} className="flex gap-1 text-text-secondary hover:bg-retro-grid/30 rounded px-1">
              <span className="text-text-muted w-10 text-right shrink-0">{event.cycle}</span>
              <span className="text-status-info w-10 shrink-0">{hexWord(event.address)}</span>
              <span className={`font-bold w-8 shrink-0 ${
                event.mnemonic === "EI" || event.mnemonic === "CLI" ? "text-status-ok" :
                event.mnemonic === "DI" || event.mnemonic === "SEI" ? "text-status-error" :
                "text-status-warn"
              }`}>
                {event.mnemonic}
              </span>
              <span className="text-text-muted">{event.operands}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
