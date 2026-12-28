"use client";

import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import { breakpointMarks, useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import { hexInputHint, parseHexInput } from "@/tools/ide/lib/parse-num";
import { usePrefersReducedMotion } from "@/core/hooks/useMediaQuery";

/** Check if a mnemonic is a branch/jump/call instruction */
const JUMP_MNEMONICS = new Set([
  "JP", "JR", "CALL", "DJNZ", "RST",
  "JMP", "JSR", "BRA", "BNE", "BEQ", "BCS", "BCC", "BMI", "BPL", "BVS", "BVC",
  "BSR", "BHI", "BLS", "BGE", "BLT", "BGT", "BLE",
]);

/** Extract target address from operands like "$4000" or "NZ,$4000" */
function extractTarget(mnemonic: string, operands: string): number | null {
  if (!JUMP_MNEMONICS.has(mnemonic.toUpperCase())) return null;
  // Match hex addresses in various formats
  const match = operands.match(/\$([0-9A-Fa-f]{2,4})(?:\s|$|,|\))/);
  if (match) return parseInt(match[1], 16);
  const match2 = operands.match(/0x([0-9A-Fa-f]{2,4})/i);
  if (match2) return parseInt(match2[1], 16);
  const match3 = operands.match(/([0-9A-Fa-f]{4})H/i);
  if (match3) return parseInt(match3[1], 16);
  return null;
}

export default function DisassemblyPanel() {
  const { disassembly, breakpoints, toggleBreakpointsAt } = useDebuggerStore();
  const trackPC = useDebuggerStore((s) => s.trackPC);
  const [gotoInput, setGotoInput] = useState("");
  const [rejected, setRejected] = useState(false);

  const marks = useMemo(() => breakpointMarks(breakpoints), [breakpoints]);

  // Set of addresses visible in current disassembly
  const visibleAddresses = useMemo(() => new Set(disassembly.map((l) => l.address)), [disassembly]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  // Auto-scroll to current PC
  useEffect(() => {
    if (!trackPC || !scrollRef.current) return;
    const pcRow = scrollRef.current.querySelector("[data-current-pc]");
    if (pcRow) {
      // At every step of the program: at once, for someone who asked for less motion.
      pcRow.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
    }
  }, [disassembly, trackPC, reducedMotion]);

  const handleGoto = useCallback(() => {
    const address = parseHexInput(gotoInput, 0xffff);
    setRejected(address === null);
    if (address === null) return;
    const send = useActionsStore.getState().send;
    if (send) {
      send({ type: "getDisassembly", address, count: 40 });
    }
    setGotoInput("");
  }, [gotoInput]);

  const handleGotoPC = useCallback(() => {
    const send = useActionsStore.getState().send;
    if (send) {
      send({ type: "refreshDebugInfo" });
    }
  }, []);

  return (
    <div className="h-full flex flex-col">
      {/* Go-to-address bar */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-retro-grid/50 shrink-0">
        <input
          value={gotoInput}
          onChange={(e) => {
            setGotoInput(e.target.value);
            setRejected(false);
          }}
          onKeyDown={(e) => { if (e.key === "Enter") handleGoto(); }}
          placeholder="Address (hex)"
          aria-label="Go to address (hex)"
          aria-invalid={rejected || undefined}
          className="flex-1 bg-retro-dark text-text-primary text-[10px] font-mono px-1.5 py-0.5 rounded border border-retro-grid/50 outline-none focus:border-retro-cyan"
        />
        <button
          onClick={handleGoto}
          className="px-1.5 py-0.5 text-[10px] bg-retro-grid/30 text-text-secondary rounded hover:bg-retro-grid/50"
        >
          Go
        </button>
        <button
          onClick={handleGotoPC}
          className="px-1.5 py-0.5 text-[10px] bg-retro-grid/30 text-text-secondary rounded hover:bg-retro-grid/50"
          title="Jump to current PC"
        >
          PC
        </button>
      </div>
      {rejected && <p role="alert" className="px-2 py-0.5 text-[10px] text-status-error shrink-0">{hexInputHint(0xffff)}</p>}

      {disassembly.length === 0 ? (
        <div className="p-2">
          <div className="text-xs text-text-muted italic">Run or step to see disassembly</div>
        </div>
      ) : (
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto font-mono text-[10px] leading-4 p-2">
          {disassembly.map((line) => (
            <div
              key={line.address}
              data-current-pc={line.isCurrentPC ? "" : undefined}
              className={`flex items-center gap-1 px-1 rounded ${
                line.isCurrentPC
                  ? "bg-status-warn/20 text-status-warn"
                  : "text-text-secondary hover:bg-retro-grid/30"
              }`}
            >
              {/* Breakpoint indicator */}
              <button
                onClick={() => toggleBreakpointsAt(line.address)}
                className="w-3 text-center shrink-0 cursor-pointer hover:text-status-error"
                title={marks.get(line.address) === "on" ? "Remove breakpoint" : marks.has(line.address) ? "Remove breakpoint (switched off)" : "Add breakpoint"}
              >
                {marks.get(line.address) === "on" ? (
                  <span className="text-status-error">●</span>
                ) : marks.has(line.address) ? (
                  <span className="text-status-error">○</span>
                ) : line.isCurrentPC ? (
                  <span className="text-status-warn">▶</span>
                ) : (
                  <span className="opacity-0 hover:opacity-50 text-status-error">●</span>
                )}
              </button>
              {/* Address */}
              <span className="text-status-info w-10 text-right shrink-0">
                {hexWord(line.address)}
              </span>
              {/* Bytes */}
              <span className="text-text-muted w-20 shrink-0">
                {line.bytes.map((b) => hexByte(b)).join(" ")}
              </span>
              {/* Mnemonic */}
              <span className="text-retro-cyan font-bold w-10 shrink-0">{line.mnemonic}</span>
              {/* Operands */}
              <span className="text-text-primary">{line.operands}</span>
              {/* Jump target indicator */}
              {(() => {
                const target = extractTarget(line.mnemonic, line.operands);
                if (target === null) return null;
                if (visibleAddresses.has(target)) {
                  return <span className="text-text-muted ml-1">&#x2193;</span>;
                }
                return (
                  <button
                    onClick={() => {
                      const send = useActionsStore.getState().send;
                      if (send) send({ type: "getDisassembly", address: target, count: 40 });
                    }}
                    className="text-text-muted hover:text-status-info ml-1"
                    title={`Jump to ${hexWord(target)}`}
                  >
                    &#x2192;{hexWord(target)}
                  </button>
                );
              })()}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
