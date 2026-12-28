"use client";

import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { EditorStatusBar } from "@/core/editor/sections/EditorStatusBar";
import type { EmulatorRunState } from "@/tools/ide/lib/types/emulator";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useIsMac } from "@/core/hooks/useKeyboardShortcuts";
import { shortcutLabel } from "@/tools/ide/lib/shortcuts";

/** What the machine is doing, in a word. A machine that is off read "Ready", over a screen that was black for no reason given. */
const RUN_STATE_LABELS: Record<EmulatorRunState, string> = { running: "Running", paused: "Paused", stepping: "Stepping", stopped: "Stopped" };

/**
 * The IDE's status bar.
 *
 * The chrome — surface, border, padding, sideways scrolling when the content is
 * wider than the screen — comes from the shared `EditorStatusBar`, which is what
 * the character, binary and chiptune editors use. This component is now only the
 * IDE's own readouts and which slot each belongs in.
 *
 * `layout="spread"` rather than the default: the left cluster carries four
 * readouts and the right three shortcut hints, and neither fits the balanced
 * layout's fixed 6rem outer slots.
 */
export default function StatusBar({ machineConfig }: { machineConfig: MachineConfig | null }) {
  const runState = useEmulatorStore((s) => s.runState);
  const effectiveClockHz = useEmulatorStore((s) => s.effectiveClockHz);
  const soundWaits = useEmulatorStore((s) => s.audioState === "needs-user-gesture");
  const editorMode = useEditorStore((s) => s.editorMode);
  const onMac = useIsMac();

  const runStateClass =
    runState === "running"
      ? "text-status-ok"
      : runState === "paused"
        ? "text-status-warn"
        : "text-text-muted";

  const clockLabel =
    effectiveClockHz >= 1_000_000
      ? `${(effectiveClockHz / 1_000_000).toFixed(2)} MHz`
      : `${(effectiveClockHz / 1_000).toFixed(1)} kHz`;

  return (
    <EditorStatusBar
      layout="spread"
      leftSlot={
        <div className="flex items-center gap-4 text-[10px] text-text-muted">
          {machineConfig && <span className="text-text-muted">{machineConfig.name}</span>}
          <span className={runStateClass}>{RUN_STATE_LABELS[runState]}</span>
          {effectiveClockHz > 0 && (
            <span>
              {clockLabel}
              {machineConfig &&
                machineConfig.clockSpeedHz > 0 &&
                ` (${(effectiveClockHz / machineConfig.clockSpeedHz).toFixed(1)}x)`}
            </span>
          )}
          <span className={editorMode === "basic" ? "text-status-info" : "text-text-muted"}>
            {editorMode === "basic" ? "BASIC" : "ASM"}
          </span>
          {/* The browser holds sound back until the page has been clicked: any click lets it go. */}
          {soundWaits && <span className="text-status-warn">Sound is waiting for a click on the page</span>}
        </div>
      }
      rightSlot={
        <div className="flex items-center gap-4 text-[10px] text-text-muted">
          <span>{`${shortcutLabel("assemble", onMac)}: ${editorMode === "basic" ? "Compile" : "Assemble"}`}</span>
          <span>{`${shortcutLabel("runPause", onMac)}: Run/Pause`}</span>
          <span>{`${shortcutLabel("stepInto", onMac)}: Step`}</span>
        </div>
      }
    />
  );
}
