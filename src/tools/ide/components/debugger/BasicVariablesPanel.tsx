"use client";

import React from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { hexWord } from "@/tools/ide/lib/hex";

/**
 * BASIC Variables Panel — displays BASIC variables in a table.
 * Refreshed automatically when the emulator pauses.
 */
export default function BasicVariablesPanel() {
  const variables = useDebuggerStore((s) => s.basicVariables);
  const runState = useEmulatorStore((s) => s.runState);
  const isPaused = runState === "paused" || runState === "stepping";

  if (!isPaused && variables.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500 text-xs">
        Pause execution to inspect BASIC variables
      </div>
    );
  }

  if (variables.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500 text-xs italic">
        No BASIC variables defined
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto bg-[#1a1a2e]">
      <table className="w-full text-xs font-mono border-collapse">
        <thead className="sticky top-0 bg-[#22224a]">
          <tr className="text-gray-400">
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
              className="hover:bg-white/5 border-t border-gray-800/50"
            >
              <td className="px-2 py-0.5 text-blue-300 font-medium">
                {v.name}
              </td>
              <td className="px-2 py-0.5 text-gray-500">
                {v.type}
              </td>
              <td className="px-2 py-0.5 text-gray-200">
                {typeof v.value === "number"
                  ? formatNumber(v.value)
                  : v.value}
              </td>
              <td className="px-2 py-0.5 text-right text-gray-600">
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
