"use client";

import { useEffect, useCallback, useRef, useState } from "react";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { getAvailableVariants, isCrossCpuSupported } from "@/tools/ide/lib/core/converter/converter";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

import { copyToClipboard } from "@/tools/ide/lib/clipboard";
// Ensure CPUs are registered on load
registerAllCpus();

// ---------------------------------------------------------------------------
// Sample programs for quick testing
// ---------------------------------------------------------------------------

const EXAMPLES: { label: string; fromVariant: SyntaxVariant; fromCpu: string; code: string }[] = [
  {
    label: "Z80 Zilog — Hello World",
    fromVariant: "z80-zilog",
    fromCpu: "z80",
    code: `; Z80 Hello World
; Print string to console output

        .ORG    0x4000

START:  LD      HL,MESSAGE    ; Point to string
LOOP:   LD      A,(HL)        ; Get character
        OR      A             ; Check for zero
        JR      Z,DONE        ; If zero, we're done
        OUT     (0x01),A      ; Output character
        INC     HL            ; Next character
        JR      LOOP          ; Repeat

DONE:   HALT                  ; Stop

MESSAGE:
        .DB     "Hello, World!", 0x0D, 0x0A, 0
`,
  },
  {
    label: "8080 Intel — Counter",
    fromVariant: "i8080-intel",
    fromCpu: "i8080",
    code: `; Intel 8080 Counter
; Counts from 0 to 255 and outputs each value

        ORG     0000H

START:  MVI     A,00H         ; Start at 0
LOOP:   OUT     01H           ; Output value
        INR     A             ; Increment
        JNZ     LOOP          ; Loop until wrap
        HLT                   ; Done
`,
  },
  {
    label: "6502 Standard — Add Bytes",
    fromVariant: "m6502-standard",
    fromCpu: "m6502",
    code: `; 6502 Add Two Bytes
; Add values at $10 and $11, store in $12

        .ORG    $0200

START   CLC                   ; Clear carry
        LDA     $10           ; Load first byte
        ADC     $11           ; Add second byte
        STA     $12           ; Store result
        BCC     DONE          ; No overflow
        LDA     #$01          ; Set overflow flag
        STA     $13
DONE    RTS                   ; Return
`,
  },
  {
    label: "6800 Motorola — Memory Fill",
    fromVariant: "m6800-motorola",
    fromCpu: "m6800",
    code: `; 6800 Memory Fill
; Fill 256 bytes at $0100 with $FF

        ORG     $0200

START   LDX     #$0100        ; Start address
        LDAA    #$FF          ; Fill value
LOOP    STAA    $00,X         ; Store byte
        INX                   ; Next address
        CPX     #$0200        ; Done?
        BNE     LOOP          ; Not yet
        SWI                   ; Halt
`,
  },
];

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function Page() {
  const store = useConverterStore();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const availableVariants = getAvailableVariants();
  const [initialized, setInitialized] = useState(false);

  // Auto-convert on input changes (debounced).
  //
  // Reads the action off the store rather than closing over it. `useConverterStore()`
  // subscribes to the whole store, so `store` was a new object on every render — which made
  // scheduleConvert a new function on every render, which made the effect below re-run on
  // every render. doConvert() then wrote its result back to the store, re-rendering the
  // component and starting the cycle again: a self-sustaining convert every 300ms, forever,
  // with nobody touching the page.
  const scheduleConvert = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      useConverterStore.getState().doConvert();
    }, 300);
  }, []);

  useEffect(() => {
    setInitialized(true);
  }, []);

  useEffect(() => {
    if (initialized) {
      scheduleConvert();
    }
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [store.inputSource, store.fromVariant, store.toVariant, initialized, scheduleConvert]);

  // Get variant list for a CPU
  const getVariantsForCpu = (cpu: string) => {
    return availableVariants.find(v => v.cpu === cpu)?.variants ?? [];
  };

  // Check if to-CPU is compatible with from-CPU
  const isTargetCpuValid = (toCpu: string) => {
    return isCrossCpuSupported(store.fromCpu, toCpu);
  };

  const handleAutoDetect = () => {
    store.autoDetect();
  };

  const handleSwap = () => {
    store.swapDirection();
  };

  const handleExample = (example: typeof EXAMPLES[0]) => {
    store.setFromCpu(example.fromCpu);
    store.setFromVariant(example.fromVariant);
    store.setInputSource(example.code);
  };

  const handleCopyOutput = () => {
    void copyToClipboard(store.outputSource, "Output copied");
  };

  return (
    <main className="force-dark flex flex-col h-screen overflow-hidden bg-[#0a0a1a] text-gray-200">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-[#2a2a4a] bg-[#0d0d20]">
        <h1 className="text-sm font-semibold tracking-wide text-gray-300">
          Retro Assembly Syntax Converter
        </h1>
        <a
          href="/tools/ide/"
          className="text-xs text-gray-400 hover:text-gray-200 px-2 py-1 rounded hover:bg-white/10"
        >
          &larr; Back to IDE
        </a>
      </header>

      {/* Controls bar */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-2 border-b border-[#2a2a4a] bg-[#0f0f24]">
        {/* From controls */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 uppercase tracking-wider">From</span>
          <select
            value={store.fromCpu}
            onChange={e => store.setFromCpu(e.target.value)}
            className="bg-[#2a2a4a] text-gray-200 border border-[#3a3a5a] rounded px-2 py-0.5 text-sm"
          >
            {availableVariants.map(cpu => (
              <option key={cpu.cpu} value={cpu.cpu}>{cpu.cpuName}</option>
            ))}
          </select>
          <select
            value={store.fromVariant}
            onChange={e => store.setFromVariant(e.target.value as SyntaxVariant)}
            className="bg-[#2a2a4a] text-gray-200 border border-[#3a3a5a] rounded px-2 py-0.5 text-sm"
          >
            {getVariantsForCpu(store.fromCpu).map(v => (
              <option key={v.variant} value={v.variant}>{v.label}</option>
            ))}
          </select>
          <button
            onClick={handleAutoDetect}
            className="px-2 py-0.5 text-xs rounded bg-[#2a2a4a] border border-[#3a3a5a] text-gray-300 hover:bg-[#3a3a5a] hover:text-white"
            title="Auto-detect input syntax"
          >
            Detect
          </button>
        </div>

        {/* Swap button */}
        <button
          onClick={handleSwap}
          className="px-2 py-0.5 text-sm rounded bg-[#2a2a4a] border border-[#3a3a5a] text-gray-300 hover:bg-[#3a3a5a] hover:text-white"
          title="Swap source and target"
        >
          &#x21C4;
        </button>

        {/* To controls */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 uppercase tracking-wider">To</span>
          <select
            value={store.toCpu}
            onChange={e => store.setToCpu(e.target.value)}
            className="bg-[#2a2a4a] text-gray-200 border border-[#3a3a5a] rounded px-2 py-0.5 text-sm"
          >
            {availableVariants.map(cpu => (
              <option
                key={cpu.cpu}
                value={cpu.cpu}
                disabled={!isTargetCpuValid(cpu.cpu)}
              >
                {cpu.cpuName}{!isTargetCpuValid(cpu.cpu) ? " (incompatible)" : ""}
              </option>
            ))}
          </select>
          <select
            value={store.toVariant}
            onChange={e => store.setToVariant(e.target.value as SyntaxVariant)}
            className="bg-[#2a2a4a] text-gray-200 border border-[#3a3a5a] rounded px-2 py-0.5 text-sm"
          >
            {getVariantsForCpu(store.toCpu).map(v => (
              <option key={v.variant} value={v.variant}>{v.label}</option>
            ))}
          </select>
        </div>

        {/* Examples dropdown */}
        <div className="flex items-center gap-2 ml-auto">
          <select
            onChange={e => {
              const idx = parseInt(e.target.value);
              if (!isNaN(idx) && EXAMPLES[idx]) handleExample(EXAMPLES[idx]);
              e.target.value = "";
            }}
            defaultValue=""
            className="bg-[#2a2a4a] text-gray-200 border border-[#3a3a5a] rounded px-2 py-0.5 text-sm"
          >
            <option value="" disabled>Load example...</option>
            {EXAMPLES.map((ex, i) => (
              <option key={i} value={i}>{ex.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Editor panels */}
      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        {/* Source input */}
        <div className="flex flex-col flex-1 min-h-0 border-r border-[#2a2a4a]">
          <div className="flex items-center justify-between px-3 py-1 bg-[#0d0d20] border-b border-[#2a2a4a]">
            <span className="text-xs text-gray-500 uppercase tracking-wider">Source</span>
            <button
              onClick={() => store.setInputSource("")}
              className="text-xs text-gray-500 hover:text-gray-300 px-1"
              title="Clear input"
            >
              Clear
            </button>
          </div>
          <textarea
            value={store.inputSource}
            onChange={e => store.setInputSource(e.target.value)}
            onPaste={() => {
              // Auto-detect on paste after a small delay for value to update
              setTimeout(() => store.autoDetect(), 50);
            }}
            placeholder="Paste or type assembly source code here..."
            spellCheck={false}
            className="flex-1 min-h-0 resize-none bg-[#0a0a1a] text-gray-200 font-mono text-sm p-3 outline-none placeholder:text-gray-600"
            style={{ tabSize: 8 }}
          />
        </div>

        {/* Output */}
        <div className="flex flex-col flex-1 min-h-0">
          <div className="flex items-center justify-between px-3 py-1 bg-[#0d0d20] border-b border-[#2a2a4a]">
            <span className="text-xs text-gray-500 uppercase tracking-wider">Output</span>
            <button
              onClick={handleCopyOutput}
              className="text-xs text-gray-500 hover:text-gray-300 px-1"
              title="Copy output to clipboard"
              disabled={!store.outputSource}
            >
              Copy
            </button>
          </div>
          <textarea
            value={store.outputSource}
            readOnly
            placeholder="Converted output will appear here..."
            spellCheck={false}
            className="flex-1 min-h-0 resize-none bg-[#0a0a16] text-gray-200 font-mono text-sm p-3 outline-none placeholder:text-gray-600"
            style={{ tabSize: 8 }}
          />
        </div>
      </div>

      {/* Status bar */}
      <footer className="flex items-center gap-4 px-4 py-1.5 border-t border-[#2a2a4a] bg-[#0d0d20] text-xs">
        {/* Auto-detect info */}
        {store.autoDetectedVariant && (
          <span className="text-gray-400">
            Detected:{" "}
            <span className="text-blue-400">{store.autoDetectedVariant}</span>
            {" "}
            <span className="text-gray-500">
              ({Math.round(store.autoDetectConfidence * 100)}%)
            </span>
          </span>
        )}

        {/* Node count */}
        {store.nodeCount > 0 && (
          <span className="text-gray-500">
            {store.nodeCount} nodes
          </span>
        )}

        {/* Errors */}
        {store.errors.length > 0 ? (
          <span className="text-yellow-400 flex-1" title={store.errors.join("\n")}>
            {store.errors.length} warning{store.errors.length !== 1 ? "s" : ""}
            {" "}
            <span className="text-gray-500">
              ({store.errors[0]}{store.errors.length > 1 ? ` +${store.errors.length - 1} more` : ""})
            </span>
          </span>
        ) : store.outputSource ? (
          <span className="text-green-400 flex-1">Converted successfully</span>
        ) : (
          <span className="flex-1" />
        )}

        {/* Convert button */}
        <button
          onClick={() => store.doConvert()}
          className="px-3 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
        >
          Convert
        </button>
      </footer>
    </main>
  );
}
