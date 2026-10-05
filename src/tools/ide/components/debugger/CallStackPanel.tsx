"use client";

import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { callStackFrames } from "@/tools/ide/lib/debugger-views";
import { hexWord } from "@/tools/ide/lib/hex";

/**
 * Call Stack Panel — shows the call stack reconstructed from
 * the stack contents and assembly symbols.
 *
 * For Z80: CALL pushes return address (2 bytes, little-endian).
 * We read word pairs from SP upward and try to match them to symbols.
 */
export default function CallStackPanel() {
  const { stackData, cpuEndianness } = useDebuggerStore();
  const pc = useEmulatorStore((s) => s.pc);
  const assemblyResult = useEditorStore((s) => s.assemblyResult);

  const frames = callStackFrames(pc, stackData, cpuEndianness, assemblyResult?.symbols);

  if (frames.length === 0) {
    return <div className="p-2 text-xs text-text-muted italic">No call stack data</div>;
  }

  return (
    <div className="h-full overflow-auto p-2 font-mono text-[10px]">
      {frames.map((frame, i) => (
        <div
          key={i}
          className={`flex items-center gap-2 py-0.5 px-1 rounded ${
            i === 0 ? "bg-status-warn/15 text-status-warn" : "text-text-secondary hover:bg-retro-grid/30"
          }`}
        >
          <span className="text-text-muted w-3 text-right shrink-0">{i}</span>
          <span className="text-status-info w-10 shrink-0">{hexWord(frame.address)}</span>
          <span className="text-retro-cyan flex-1 truncate">{frame.label}</span>
        </div>
      ))}
    </div>
  );
}
