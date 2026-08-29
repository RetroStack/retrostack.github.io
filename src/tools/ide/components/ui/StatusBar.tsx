"use client";

import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

export default function StatusBar({ machineConfig }: { machineConfig: MachineConfig | null }) {
  const runState = useEmulatorStore((s) => s.runState);
  const effectiveClockHz = useEmulatorStore((s) => s.effectiveClockHz);
  const editorMode = useEditorStore((s) => s.editorMode);

  return (
    <div className="flex items-center px-3 py-0.5 bg-retro-navy/50 border-t border-retro-grid/50 text-[10px] text-text-muted gap-4 shrink-0">
      {machineConfig && (
        <span className="text-text-muted">{machineConfig.name}</span>
      )}
      <span
        className={
          runState === "running"
            ? "text-status-ok"
            : runState === "paused"
              ? "text-status-warn"
              : "text-text-muted"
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
      <span className={editorMode === "basic" ? "text-status-info" : "text-text-muted"}>
        {editorMode === "basic" ? "BASIC" : "ASM"}
      </span>
      <div className="flex-1" />
      <span>Ctrl+B: {editorMode === "basic" ? "Compile" : "Assemble"}</span>
      <span>F5: Run/Pause</span>
      <span>F11: Step</span>
    </div>
  );
}
