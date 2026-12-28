"use client";

import dynamic from "next/dynamic";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const EmulatorDisplay = dynamic(
  () => import("@/tools/ide/components/emulator/EmulatorDisplay"),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full bg-retro-dark text-text-muted">
        Loading emulator...
      </div>
    ),
  }
);

interface EmulatorPanelProps {
  machineId: string;
  machineConfig: MachineConfig | null;
  charRomOverride: Uint8Array | null;
  lowercaseMod: boolean;
}

export default function EmulatorPanel({
  machineId,
  machineConfig,
  charRomOverride,
  lowercaseMod,
}: EmulatorPanelProps) {
  const { crtEffects, screenScale, phosphorType } = useDisplayStore();
  const runState = useEmulatorStore((s) => s.runState);
  const effectiveClockHz = useEmulatorStore((s) => s.effectiveClockHz);

  return (
    <div className="h-full flex flex-col bg-retro-dark relative">
      <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center">
        <EmulatorDisplay
          machineId={machineId}
          displayConfig={machineConfig?.display}
          characterRomOverride={charRomOverride}
          lowercaseMod={lowercaseMod}
          crtEffects={crtEffects}
          screenScale={screenScale}
          phosphorType={phosphorType}
        />
      </div>
      {/* A machine that is off is a black screen, and nothing said so or what lights it. */}
      {runState === "stopped" && (
        <p className="shrink-0 px-2 py-1 text-center text-[11px] text-text-muted">
          The machine is off. Power On starts it, and Build &amp; Run starts it with your program.
        </p>
      )}
      {runState === "running" && effectiveClockHz > 0 && (
        <div className="absolute top-1 right-1 px-1.5 py-0.5 bg-black/60 rounded text-[9px] text-text-muted font-mono pointer-events-none">
          {effectiveClockHz >= 1_000_000
            ? `${(effectiveClockHz / 1_000_000).toFixed(2)} MHz`
            : `${(effectiveClockHz / 1_000).toFixed(1)} kHz`}
        </div>
      )}
    </div>
  );
}
