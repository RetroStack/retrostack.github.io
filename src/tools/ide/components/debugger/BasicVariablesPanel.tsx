"use client";

import React from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import { hexWord } from "@/tools/ide/lib/hex";

/**
 * BASIC Variables Panel — displays BASIC variables in a table.
 * Refreshed automatically when the emulator pauses.
 */
export default function BasicVariablesPanel() {
  const variables = useDebuggerStore((s) => s.basicVariables);
  const runState = useEmulatorStore((s) => s.runState);
  const isPaused = runState === "paused" || runState === "stepping";
  const basicDialect = useEditorStore((s) => s.basicDialect);

  // Level I keeps its variables where the reader does not look: "none defined" would be false.
  if (basicDialect && !getDialect(basicDialect)?.variableTableLayout) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted text-xs">
        The variables of this BASIC cannot be shown yet
      </div>
    );
  }

  if (!isPaused && variables.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted text-xs">
        Pause execution to inspect BASIC variables
      </div>
    );
  }

  if (variables.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted text-xs italic">
        No BASIC variables defined
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto bg-retro-navy/50">
      <table className="w-full text-xs font-mono border-collapse">
        <thead className="sticky top-0 bg-retro-purple/30">
          <tr className="text-text-muted">
            <th className="text-left px-2 py-1 font-medium">Name</th>
            <th className="text-left px-2 py-1 font-medium">Type</th>
            <th className="text-left px-2 py-1 font-medium">Value</th>
            <th className="text-right px-2 py-1 font-medium">Addr</th>
          </tr>
        </thead>
        <tbody>
          {variables.map((v, i) => (
            <tr
              key={i}
              className="hover:bg-retro-purple/20 border-t border-retro-grid/30"
            >
              <td className="px-2 py-0.5 text-status-info font-medium">
                {v.name}
              </td>
              <td className="px-2 py-0.5 text-text-muted">
                {v.type}
              </td>
              <td className="px-2 py-0.5 text-text-primary">
                {typeof v.value === "number"
                  ? formatNumber(v.value)
                  : v.value}
              </td>
              <td className="px-2 py-0.5 text-right text-text-muted">
                {hexWord(v.address)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  // Show up to 6 significant digits, trimming trailing zeros only after a
  // decimal point - an unanchored trim ate significant zeros (100000.4
  // rendered as "1").
  return n
    .toPrecision(6)
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
}
