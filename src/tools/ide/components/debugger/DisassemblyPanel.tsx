"use client";

import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";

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
  const { disassembly, breakpoints, toggleBreakpointAtAddress } = useDebuggerStore();
  const trackPC = useDebuggerStore((s) => s.trackPC);
  const [gotoInput, setGotoInput] = useState("");

  const breakpointAddresses = useMemo(() => {
    const set = new Set<number>();
    for (const bp of breakpoints) {
      if (bp.enabled && bp.address >= 0) set.add(bp.address);
    }
    return set;
  }, [breakpoints]);

  // Set of addresses visible in current disassembly
  const visibleAddresses = useMemo(() => new Set(disassembly.map((l) => l.address)), [disassembly]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to current PC
  useEffect(() => {
    if (!trackPC || !scrollRef.current) return;
    const pcRow = scrollRef.current.querySelector("[data-current-pc]");
    if (pcRow) {
      pcRow.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [disassembly, trackPC]);

  const handleGoto = useCallback(() => {
    const trimmed = gotoInput.trim().replace(/^0x/i, "").replace(/^\$/, "");
    const address = parseInt(trimmed, 16);
    if (isNaN(address) || address < 0 || address > 0xffff) return;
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
      <div className="flex items-center gap-1 px-2 py-1 border-b border-[#2a2a4a] shrink-0">
        <input
          value={gotoInput}
          onChange={(e) => setGotoInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleGoto(); }}
          placeholder="Go to address..."
          className="flex-1 bg-[#0a0a1a] text-gray-200 text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#3a3a5a] outline-none focus:border-blue-500"
        />
        <button
          onClick={handleGoto}
          className="px-1.5 py-0.5 text-[10px] bg-[#2a2a4a] text-gray-300 rounded hover:bg-[#3a3a5a]"
        >
          Go
        </button>
        <button
          onClick={handleGotoPC}
          className="px-1.5 py-0.5 text-[10px] bg-[#2a2a4a] text-gray-300 rounded hover:bg-[#3a3a5a]"
          title="Jump to current PC"
        >
          PC
        </button>
      </div>

      {disassembly.length === 0 ? (
        <div className="p-2">
          <div className="text-xs text-gray-500 italic">Run or step to see disassembly</div>
        </div>
      ) : (
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto font-mono text-[10px] leading-4 p-2">
          {disassembly.map((line) => (
            <div
              key={line.address}
              data-current-pc={line.isCurrentPC ? "" : undefined}
              className={`flex items-center gap-1 px-1 rounded ${
                line.isCurrentPC
                  ? "bg-yellow-900/40 text-yellow-200"
                  : "text-gray-300 hover:bg-[#2a2a4a]"
              }`}
            >
              {/* Breakpoint indicator */}
              <button
                onClick={() => toggleBreakpointAtAddress(line.address)}
                className="w-3 text-center shrink-0 cursor-pointer hover:text-red-400"
                title={breakpointAddresses.has(line.address) ? "Remove breakpoint" : "Add breakpoint"}
              >
                {breakpointAddresses.has(line.address) ? (
                  <span className="text-red-500">●</span>
                ) : line.isCurrentPC ? (
                  <span className="text-yellow-400">▶</span>
                ) : (
                  <span className="opacity-0 hover:opacity-50 text-red-500">●</span>
                )}
              </button>
              {/* Address */}
              <span className="text-blue-400 w-10 text-right shrink-0">
                {hexWord(line.address)}
              </span>
              {/* Bytes */}
              <span className="text-gray-500 w-20 shrink-0">
                {line.bytes.map((b) => hexByte(b)).join(" ")}
              </span>
              {/* Mnemonic */}
              <span className="text-cyan-300 font-bold w-10 shrink-0">{line.mnemonic}</span>
              {/* Operands */}
              <span className="text-gray-200">{line.operands}</span>
              {/* Jump target indicator */}
              {(() => {
                const target = extractTarget(line.mnemonic, line.operands);
                if (target === null) return null;
                if (visibleAddresses.has(target)) {
                  return <span className="text-gray-600 ml-1">&#x2193;</span>;
                }
                return (
                  <button
                    onClick={() => {
                      const send = useActionsStore.getState().send;
                      if (send) send({ type: "getDisassembly", address: target, count: 40 });
                    }}
                    className="text-gray-600 hover:text-blue-400 ml-1"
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
