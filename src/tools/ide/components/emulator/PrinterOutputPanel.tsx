"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { errorMessage } from "@/core/lib/errors";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { printScreen } from "@/tools/ide/lib/peripheral-actions";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

export default function PrinterOutputPanel() {
  const text = usePrinterStore((s) => s.text);
  const revision = usePrinterStore((s) => s.revision);
  const clear = usePrinterStore((s) => s.clear);
  const scrollRef = useRef<HTMLPreElement>(null);
  // The Screen Printer has no port a program can reach: this button is how it prints.
  const machineId = useEditorStore((s) => s.machineId);
  const peripheralsVersion = useMachineOptionsStore((s) => s.peripheralsVersion);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the version is the signal that what is plugged in changed
  const hasScreenPrinter = useMemo(() => getEnabledPeripherals(machineId).has("screen-printer"), [machineId, peripheralsVersion]);
  const handlePrintScreen = () => {
    printScreen().catch((e: unknown) => useToastStore.getState().addToast(`The screen was not printed: ${errorMessage(e)}`, "error"));
  };

  // Auto-scroll to bottom on new output
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [revision]);

  // Emulated green-bar printer paper: a fixed light surface in either theme, so
  // its own greys stay literal rather than moving onto the theme tokens - those
  // would flip to pale text on white paper in dark mode.
  return (
    <div className="h-full flex flex-col bg-[#fafaf5]">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-gray-300 bg-gray-100">
        <span className="text-xs font-medium text-gray-600">Printer Output</span>
        <div className="flex items-center gap-1">
          {hasScreenPrinter && (
            <button
              onClick={handlePrintScreen}
              title="Print what the screen shows onto the paper"
              className="text-[10px] px-1.5 py-0.5 rounded bg-gray-200 hover:bg-gray-300 text-gray-600"
            >
              Print Screen
            </button>
          )}
          <button
            onClick={clear}
            className="text-[10px] px-1.5 py-0.5 rounded bg-gray-200 hover:bg-gray-300 text-gray-600"
          >
            Clear
          </button>
        </div>
      </div>
      {/* Output area — styled like printer paper */}
      <pre
        ref={scrollRef}
        className="flex-1 overflow-auto p-3 m-0 text-xs leading-relaxed"
        style={{
          fontFamily: "'Courier New', Courier, monospace",
          color: "#1a1a1a",
          whiteSpace: "pre-wrap",
          wordBreak: "break-all",
          // Subtle green-bar paper effect
          backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 15px, #f0f5f0 15px, #f0f5f0 30px)",
          backgroundSize: "100% 30px",
        }}
      >
        {text || <span className="text-gray-500 italic">No output yet</span>}
      </pre>
    </div>
  );
}
