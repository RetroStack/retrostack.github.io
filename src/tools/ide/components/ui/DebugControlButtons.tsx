"use client";

import { useCallback } from "react";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { PlayIcon } from "./icons/PlayIcon";
import { PauseIcon } from "./icons/PauseIcon";
import { StepIntoIcon } from "./icons/StepIntoIcon";
import { StepOverIcon } from "./icons/StepOverIcon";
import { StepOutIcon } from "./icons/StepOutIcon";
import { TrackPCIcon } from "./icons/TrackPCIcon";
import { basicStepCommand } from "@/tools/ide/lib/basic-step";
import { useIsMac } from "@/core/hooks/useKeyboardShortcuts";
import { shortcutLabel } from "@/tools/ide/lib/shortcuts";

export default function DebugControlButtons() {
  const { onRun, onPause, onStep, onStepOver, onStepOut, send } = useActionsStore();
  const runState = useEmulatorStore((s) => s.runState);
  const trackPC = useDebuggerStore((s) => s.trackPC);
  const setTrackPC = useDebuggerStore((s) => s.setTrackPC);
  const activeDebugPanel = useDebuggerStore((s) => s.activeDebugPanel);
  const editorMode = useEditorStore((s) => s.editorMode);
  const basicDialect = useEditorStore((s) => s.basicDialect);
  const onMac = useIsMac();

  const isRunning = runState === "running";
  const isBasicDebugActive = activeDebugPanel === "basic-debug" && editorMode === "basic";

  /** Context-aware step: BASIC line step when BASIC debug panel is active */
  const handleStep = useCallback(() => {
    if (isBasicDebugActive && send) {
      const command = basicStepCommand(basicDialect, useDebuggerStore.getState().basicSourceMap);
      if (command) {
        send(command);
        return;
      }
    }
    onStep?.();
  }, [isBasicDebugActive, send, basicDialect, onStep]);

  return (
    <div className="flex items-center gap-0.5" onDoubleClick={(e) => e.stopPropagation()}>
      <button
        onClick={isRunning ? (onPause ?? undefined) : (onRun ?? undefined)}
        className={`w-5 h-5 flex items-center justify-center rounded hover:bg-retro-purple/30 ${
          isRunning ? "text-status-warn" : "text-status-ok"
        }`}
        title={`${isRunning ? "Pause" : "Run"} (${shortcutLabel("runPause", onMac)})`}
      >
        {isRunning ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button
        onClick={handleStep}
        disabled={isRunning}
        className="w-5 h-5 flex items-center justify-center rounded text-text-secondary hover:bg-retro-purple/30 disabled:opacity-30 disabled:hover:bg-transparent"
        title={`${isBasicDebugActive ? "Step BASIC Line" : "Step Into"} (${shortcutLabel("stepInto", onMac)})`}
      >
        <StepIntoIcon />
      </button>
      <button
        onClick={onStepOver ?? undefined}
        disabled={isRunning}
        className="w-5 h-5 flex items-center justify-center rounded text-text-secondary hover:bg-retro-purple/30 disabled:opacity-30 disabled:hover:bg-transparent"
        title={`Step Over (${shortcutLabel("stepOver", onMac)})`}
      >
        <StepOverIcon />
      </button>
      <button
        onClick={onStepOut ?? undefined}
        disabled={isRunning}
        className="w-5 h-5 flex items-center justify-center rounded text-text-secondary hover:bg-retro-purple/30 disabled:opacity-30 disabled:hover:bg-transparent"
        title={`Step Out (${shortcutLabel("stepOut", onMac)})`}
      >
        <StepOutIcon />
      </button>
      <div className="w-px h-3 bg-retro-grid/50 mx-0.5" />
      <button
        onClick={() => setTrackPC(!trackPC)}
        className={`w-5 h-5 flex items-center justify-center rounded ${
          trackPC ? "text-status-warn bg-retro-grid/30" : "text-text-secondary hover:bg-retro-purple/30"
        }`}
        title={trackPC ? "Stop tracking PC" : "Track PC"}
      >
        <TrackPCIcon />
      </button>
    </div>
  );
}
