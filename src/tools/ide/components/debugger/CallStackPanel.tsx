"use client";

import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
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

  // Build reverse symbol map (address → label)
  const addrToLabel = new Map<number, string>();
  if (assemblyResult?.symbols) {
    for (const [label, addr] of assemblyResult.symbols) {
      addrToLabel.set(addr, label);
    }
  }

  // Find nearest symbol for an address
  function nearestSymbol(addr: number): string {
    const exact = addrToLabel.get(addr);
    if (exact) return exact;
    // Find closest label below this address
    let bestLabel = "";
    let bestDist = Infinity;
    for (const [labelAddr, label] of addrToLabel) {
      const dist = addr - labelAddr;
      if (dist >= 0 && dist < bestDist) {
        bestDist = dist;
        bestLabel = dist === 0 ? label : `${label}+${dist}`;
      }
    }
    return bestLabel || hexWord(addr);
  }

  // Build call stack from stack data (pairs of bytes = return addresses)
  const frames: { address: number; label: string }[] = [];

  // Current frame
  if (pc !== null) {
    frames.push({ address: pc, label: nearestSymbol(pc) });
  }

  // Return addresses on stack
  for (let i = 0; i + 1 < stackData.length; i += 2) {
    const lo = stackData[i];
    const hi = stackData[i + 1];
    if (!lo || !hi) break;
    const retAddr = cpuEndianness === "little"
      ? lo.value | (hi.value << 8)
      : (lo.value << 8) | hi.value;
    if (retAddr === 0) continue;
    frames.push({ address: retAddr, label: nearestSymbol(retAddr) });
  }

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
