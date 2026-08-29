"use client";

import React, { useMemo } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

/**
 * BASIC Debug Panel — shows the BASIC source listing with:
 *   - Current BASIC line highlighted (yellow)
 *   - Breakpoint dots in the gutter (click to toggle)
 *   - Line numbers from the BASIC source
 */
export default function BasicDebugPanel() {
  const basicSource = useEditorStore((s) => s.basicSource);
  const currentBasicLine = useDebuggerStore((s) => s.currentBasicLine);
  const basicBreakpoints = useDebuggerStore((s) => s.basicBreakpoints);
  const toggleBasicBreakpoint = useDebuggerStore((s) => s.toggleBasicBreakpoint);
  const runState = useEmulatorStore((s) => s.runState);
  const isPaused = runState === "paused" || runState === "stepping";

  // Parse BASIC source into lines with their line numbers
  const parsedLines = useMemo(() => {
    const result: { lineNum: number | null; text: string; editorLine: number }[] = [];
    const rawLines = basicSource.split(/\r?\n/);
    for (let i = 0; i < rawLines.length; i++) {
      const raw = rawLines[i];
      const match = raw.match(/^\s*(\d+)\s?(.*)/);
      if (match) {
        result.push({
          lineNum: parseInt(match[1], 10),
          text: raw,
          editorLine: i + 1,
        });
      } else if (raw.trim().length > 0) {
        result.push({ lineNum: null, text: raw, editorLine: i + 1 });
      }
    }
    return result;
  }, [basicSource]);

  const bpSet = useMemo(
    () => new Set(basicBreakpoints.filter((b) => b.enabled).map((b) => b.lineNumber)),
    [basicBreakpoints],
  );

  return (
    <div className="h-full overflow-auto bg-retro-navy/50 text-xs font-mono">
      {parsedLines.length === 0 ? (
        <div className="p-3 text-text-muted italic">No BASIC source loaded</div>
      ) : (
        <table className="w-full border-collapse">
          <tbody>
            {parsedLines.map((line, idx) => {
              const isCurrent = isPaused && line.lineNum !== null && line.lineNum === currentBasicLine;
              const hasBp = line.lineNum !== null && bpSet.has(line.lineNum);
              return (
                <tr
                  key={idx}
                  className={`${isCurrent ? "bg-status-warn/20" : "hover:bg-retro-purple/20"}`}
                >
                  {/* Breakpoint gutter */}
                  <td
                    className="w-5 text-center cursor-pointer select-none"
                    onClick={() => {
                      if (line.lineNum !== null) toggleBasicBreakpoint(line.lineNum);
                    }}
                  >
                    {hasBp ? (
                      <span className="text-status-error">●</span>
                    ) : isCurrent ? (
                      <span className="text-status-warn">▶</span>
                    ) : null}
                  </td>
                  {/* Line number */}
                  <td className="w-12 text-right pr-2 text-text-muted select-none">
                    {line.lineNum ?? ""}
                  </td>
                  {/* Source text */}
                  <td
                    className={`pl-2 pr-3 whitespace-pre ${
                      isCurrent ? "text-status-warn" : "text-text-secondary"
                    }`}
                  >
                    {line.text}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
