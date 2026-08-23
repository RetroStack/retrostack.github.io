"use client";

import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

export default function StatusBar({ machineConfig }: { machineConfig: MachineConfig | null }) {
  const runState = useEmulatorStore((s) => s.runState);
  const effectiveClockHz = useEmulatorStore((s) => s.effectiveClockHz);
  const editorMode = useEditorStore((s) => s.editorMode);

  return (
    <div className="flex items-center px-3 py-0.5 bg-[#1a1a2e] border-t border-[#2a2a4a] text-[10px] text-gray-500 gap-4 shrink-0">
      {machineConfig && (
        <span className="text-gray-400">{machineConfig.name}</span>
      )}
      <span
        className={
          runState === "running"
            ? "text-green-400"
            : runState === "paused"
              ? "text-yellow-400"
              : "text-gray-500"
        }
      >
        {runState === "running" ? "Running" : runState === "paused" ? "Paused" : "Ready"}
      </span>
      {effectiveClockHz > 0 && (
        <span>
          {effectiveClockHz >= 1_000_000
            ? `${(effectiveClockHz / 1_000_000).toFixed(2)} MHz`
            : `${(effectiveClockHz / 1_000).toFixed(1)} kHz`}
          {machineConfig && machineConfig.clockSpeedHz > 0 && ` (${(effectiveClockHz / machineConfig.clockSpeedHz).toFixed(1)}x)`}
        </span>
      )}
      <span className={editorMode === "basic" ? "text-blue-400" : "text-gray-400"}>
        {editorMode === "basic" ? "BASIC" : "ASM"}
      </span>
      <div className="flex-1" />
      <span>Ctrl+B: {editorMode === "basic" ? "Compile" : "Assemble"}</span>
      <span>F5: Run/Pause</span>
      <span>F11: Step</span>
    </div>
  );
}
