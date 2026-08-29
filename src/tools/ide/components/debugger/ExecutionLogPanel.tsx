"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import type { ExecutionLogEntry } from "@/tools/ide/store/debugger-store";
import { hexWord, hexByte } from "@/tools/ide/lib/hex";
import { triggerDownload } from "@/core/lib/download";

const ENTRIES_PER_PAGE = 20;

export default function ExecutionLogPanel() {
  const executionLog = useDebuggerStore((s) => s.executionLog);
  const executionLogEnabled = useDebuggerStore((s) => s.executionLogEnabled);
  const setExecutionLogEnabled = useDebuggerStore((s) => s.setExecutionLogEnabled);

  const [page, setPage] = useState(0);
  const [autoScroll, setAutoScroll] = useState(true);
  const [visibleRows, setVisibleRows] = useState(ENTRIES_PER_PAGE);
  const [filter, setFilter] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Measure visible rows via ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const h = entry.contentRect.height;
        // Each row is ~16px (leading-4 = 1rem = 16px at 10px font)
        const rows = Math.max(4, Math.floor(h / 16));
        setVisibleRows(rows);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Filter log entries
  const filteredLog = useMemo(() => {
    if (!filter) return executionLog;
    const q = filter.toLowerCase();
    return executionLog.filter((e) =>
      hexWord(e.address).toLowerCase().includes(q) ||
      e.mnemonic.toLowerCase().includes(q) ||
      e.operands.toLowerCase().includes(q) ||
      e.changes.some((c) => c.reg.toLowerCase().includes(q))
    );
  }, [executionLog, filter]);

  const exportCSV = useCallback(() => {
    const header = "Entry,Address,Bytes,Mnemonic,Operands,Cycle,Changes\n";
    const rows = filteredLog.map((e, i) => {
      const bytes = e.bytes.map((b) => hexByte(b)).join(" ");
      const changes = e.changes.map((c) => `${c.reg}:${hexWord(c.from)}->${hexWord(c.to)}`).join("; ");
      return `${i + 1},${hexWord(e.address)},${bytes},${e.mnemonic},"${e.operands}",${e.cycle},"${changes}"`;
    });
    const csv = header + rows.join("\n");
    triggerDownload(new Blob([csv], { type: "text/csv" }), `execution-log-${Date.now()}.csv`);
  }, [filteredLog]);

  const totalPages = Math.max(1, Math.ceil(filteredLog.length / visibleRows));

  // While auto-scroll is on the view follows the last page as entries arrive; the page
  // state only matters once the user has navigated away from it.
  const currentPage = autoScroll ? totalPages - 1 : Math.min(page, totalPages - 1);

  const goToPage = useCallback((p: number) => {
    const clamped = Math.max(0, Math.min(p, totalPages - 1));
    setPage(clamped);
    // If navigating to last page, re-enable auto-scroll
    setAutoScroll(clamped === totalPages - 1);
  }, [totalPages]);

  // Slice entries for current page
  const startIdx = currentPage * visibleRows;
  const pageEntries = filteredLog.slice(startIdx, startIdx + visibleRows);

  if (!executionLogEnabled) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-text-muted text-xs">
        <p>Enable execution logging to track instruction flow</p>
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
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-retro-grid/50 shrink-0">
        <button
          onClick={() => goToPage(0)}
          className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary"
          title="First page"
        >
          ⏮
        </button>
        <button
          onClick={() => goToPage(currentPage - 1)}
          className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary"
          title="Previous page"
        >
          ◀
        </button>
        <span className="text-[10px] font-mono text-text-muted min-w-[48px] text-center">
          {currentPage + 1}/{totalPages}
        </span>
        <button
          onClick={() => goToPage(currentPage + 1)}
          className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary"
          title="Next page"
        >
          ▶
        </button>
        <button
          onClick={() => goToPage(totalPages - 1)}
          className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary"
          title="Last page"
        >
          ⏭
        </button>

        {/* Filter */}
        <input
          type="text"
          value={filter}
          onChange={(e) => { setFilter(e.target.value); setPage(0); }}
          placeholder="Filter..."
          className="bg-retro-dark text-text-primary border border-retro-grid/50 rounded px-1 py-0.5 text-[10px] w-16 font-mono outline-none focus:border-retro-cyan"
        />

        <div className="flex-1" />

        <span className="text-[10px] text-text-muted">{filteredLog.length}{filter ? `/${executionLog.length}` : ""} entries</span>

        <div className="w-px h-3 bg-retro-grid/50 mx-0.5" />

        <button
          onClick={() => {
            useDebuggerStore.getState().setExecutionLog([]);
            setPage(0);
          }}
          className="px-1.5 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary"
          title="Clear log"
        >
          Clear
        </button>
        <button
          onClick={exportCSV}
          className="px-1.5 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary"
          title="Export as CSV"
        >
          CSV
        </button>
        <button
          onClick={() => setExecutionLogEnabled(false)}
          className="px-1.5 py-0.5 bg-status-error/15 text-text-secondary rounded text-[10px] hover:bg-status-error/25"
          title="Disable execution logging"
        >
          Disable
        </button>
      </div>

      {/* Log entries */}
      <div ref={containerRef} className="flex-1 min-h-0 overflow-hidden font-mono text-[10px] leading-4 px-2 py-1">
        {pageEntries.length > 0 ? (
          pageEntries.map((entry, i) => (
            <div key={startIdx + i} className="group flex gap-1 whitespace-nowrap text-text-secondary hover:bg-retro-grid/30 rounded px-1">
              {/* Sequential entry number */}
              <span className="text-text-muted shrink-0 w-3 text-right">
                {startIdx + i + 1}
              </span>
              {/* Cycle delta */}
              <span className="text-text-muted shrink-0 w-6 text-right">
                {startIdx + i === 0
                  ? "\u2026"
                  : `+${entry.cycle - (executionLog[startIdx + i - 1]?.cycle ?? entry.cycle)}`}
              </span>
              {/* Address */}
              <span className="text-status-info w-10 text-right shrink-0">{hexWord(entry.address)}</span>
              {/* Bytes */}
              <span className="text-text-muted w-20 shrink-0">
                {entry.bytes.map((b) => hexByte(b)).join(" ")}
              </span>
              {/* Mnemonic */}
              <span className="text-retro-cyan font-bold w-10 shrink-0">{entry.mnemonic}</span>
              {/* Operands */}
              <span className="text-text-primary w-20 shrink-0">{entry.operands}</span>
              <span className="text-text-muted truncate">
                {entry.changes.length > 0
                  ? entry.changes.map((c, ci) => {
                      const fmt = c.from > 0xff || c.to > 0xff ? hexWord : hexByte;
                      return (
                        <span key={ci}>
                          {ci > 0 && " "}
                          <span className="group-hover:text-retro-cyan">{c.reg.toUpperCase()}</span>
                          <span>:</span>
                          <span className="group-hover:text-status-warn">{fmt(c.from)}</span>
                          <span className="group-hover:text-text-muted">{"\u2192"}</span>
                          <span className="group-hover:text-status-ok">{fmt(c.to)}</span>
                        </span>
                      );
                    })
                  : null}
                {entry.memWrites?.map((w, wi) => (
                  <span key={`m${wi}`}>
                    {(entry.changes.length > 0 || wi > 0) && " "}
                    <span className="group-hover:text-retro-cyan">[{hexWord(w.address)}]</span>
                    <span>:</span>
                    <span className="group-hover:text-status-warn">{hexByte(w.from)}</span>
                    <span className="group-hover:text-text-muted">{"\u2192"}</span>
                    <span className="group-hover:text-status-ok">{hexByte(w.value)}</span>
                  </span>
                ))}
              </span>
            </div>
          ))
        ) : (
          <div className="text-text-muted italic text-xs pt-2">
            No entries yet — run or step to capture instructions
          </div>
        )}
      </div>
    </div>
  );
}
