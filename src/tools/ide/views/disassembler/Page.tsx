"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus, getCpu } from "@/tools/ide/lib/cpu/registry";
import type { DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";
import type { SyntaxProfile, SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import { downloadSource } from "@/tools/ide/lib/persistence";
import { readFileBytes } from "@/tools/ide/lib/read-file";

// Ensure CPUs are registered on load
registerAllCpus();

// ---------------------------------------------------------------------------
// Syntax formatting helpers
// ---------------------------------------------------------------------------

/** Format a hex address value according to the syntax profile's preferred hex format. */
function formatHexValue(value: number, width: 2 | 4, profile: SyntaxProfile): string {
  const raw = width === 4
    ? (value & 0xffff).toString(16).toUpperCase().padStart(4, "0")
    : (value & 0xff).toString(16).toUpperCase().padStart(2, "0");
  const fmt = profile.hexFormats[0];
  if (!fmt) return `0x${raw}`;
  if (fmt.prefix) return `${fmt.prefix}${raw}`;
  if (fmt.suffix) {
    // Leading zero if starts with A-F (standard assembler convention)
    const needs0 = /^[A-F]/.test(raw);
    return `${needs0 ? "0" : ""}${raw}${fmt.suffix}`;
  }
  return `0x${raw}`;
}

/**
 * Post-process disassembler operand text to match the selected syntax profile.
 * Transforms hex formats and indirect addressing syntax.
 */
function formatForSyntax(text: string, profile: SyntaxProfile): string {
  if (!text) return text;
  let result = text;

  const fmt = profile.hexFormats[0];
  if (fmt) {
    // Transform 0xNN and 0xNNNN hex values
    result = result.replace(/0x([0-9A-F]{1,4})/g, (_, hex: string) => {
      if (fmt.prefix) return `${fmt.prefix}${hex}`;
      if (fmt.suffix) {
        const needs0 = /^[A-F]/.test(hex);
        return `${needs0 ? "0" : ""}${hex}${fmt.suffix}`;
      }
      return `0x${hex}`;
    });
  }

  // Transform indirect syntax: (REG) → [REG] for bracket-style profiles
  if (profile.indirectSyntax === "brackets") {
    result = result.replace(/\(([A-Z]{2,3}(?:[+-]\d+)?)\)/g, "[$1]");
  }

  return result;
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function Page() {
  const [binaryData, setBinaryData] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cpuId, setCpuId] = useState("z80");
  const [syntaxVariant, setSyntaxVariant] = useState<SyntaxVariant>(
    getCpu("z80").defaultSyntax.variant
  );
  const [startAddress, setStartAddress] = useState("0000");
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allCpus = useMemo(() => getAllCpus(), []);

  const cpuDef = useMemo(() => getCpu(cpuId), [cpuId]);

  const syntaxProfile: SyntaxProfile = useMemo(() => {
    return cpuDef.syntaxProfiles.find(p => p.variant === syntaxVariant)
      ?? cpuDef.defaultSyntax;
  }, [cpuDef, syntaxVariant]);

  // When CPU changes, reset syntax to the new CPU's default
  // `preserveOrder`: CPUs are registered in family order and syntax profiles in
  // the order the CPU declares them. Both mean something; alphabetical does not.
  const cpuOptions = useMemo(
    () => allCpus.map((cpu) => ({ value: cpu.id, label: cpu.name })),
    [allCpus],
  );

  const syntaxOptions = useMemo(
    () => cpuDef.syntaxProfiles.map((profile) => ({ value: profile.variant as string, label: profile.label })),
    [cpuDef],
  );

  const handleCpuChange = useCallback((newCpuId: string) => {
    setCpuId(newCpuId);
    const def = getCpu(newCpuId);
    setSyntaxVariant(def.defaultSyntax.variant);
  }, []);

  // Disassemble binary data
  const disassembly: DisassembledInstruction[] = useMemo(() => {
    if (!binaryData || binaryData.length === 0) return [];
    const addr = parseInt(startAddress, 16) || 0;
    try {
      const readByte = (a: number): number => {
        const offset = (a & 0xffff) - addr;
        return offset >= 0 && offset < binaryData.length ? binaryData[offset] : 0;
      };
      const maxInstructions = Math.min(binaryData.length, 100_000);
      const result = cpuDef.disassemble(addr, maxInstructions, readByte);
      const endAddr = (addr + binaryData.length) & 0xffff;
      // Handle address wrapping: if endAddr <= addr, we've wrapped, include all
      if (endAddr <= addr && binaryData.length < 0x10000) {
        return result.filter(instr => instr.address >= addr || instr.address < endAddr);
      }
      return result.filter(instr => instr.address < endAddr);
    } catch {
      return [];
    }
  }, [binaryData, cpuDef, startAddress]);

  // File loading
  const loadFile = useCallback((file: File) => {
    setLoadError(null);
    readFileBytes(file).then(
      (data) => {
        setBinaryData(data);
        setFileName(file.name);
      },
      (e: Error) => setLoadError(e.message),
    );
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
    // Reset so same file can be re-selected
    e.target.value = "";
  }, [loadFile]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  }, [loadFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
  }, []);

  // Address input handler — only accept hex chars
  const handleAddressChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^0-9A-Fa-f]/g, "").slice(0, 4);
    setStartAddress(val);
  }, []);

  // Export as .asm
  const handleExport = useCallback(() => {
    if (disassembly.length === 0) return;
    const comment = syntaxProfile.commentPrefixes[0] || ";";
    const dp = syntaxProfile.directivePrefix;
    const addr = parseInt(startAddress, 16) || 0;
    const lines: string[] = [];

    lines.push(`${comment} Disassembly of ${fileName || "binary"}`);
    lines.push(`${comment} CPU: ${cpuDef.name}`);
    lines.push(`${comment} Syntax: ${syntaxProfile.label}`);
    lines.push(`${comment} Generated by Retro Assembly IDE`);
    lines.push("");
    lines.push(`        ${dp}ORG     ${formatHexValue(addr, 4, syntaxProfile)}`);
    lines.push("");

    for (const instr of disassembly) {
      const mnemonic = instr.mnemonic;
      const operands = formatForSyntax(instr.operands, syntaxProfile);
      const asm = operands
        ? `${mnemonic.padEnd(8)}${operands}`
        : mnemonic;
      const bytesStr = instr.bytes.map(b => hexByte(b)).join(" ");
      lines.push(
        `        ${asm.padEnd(24)}${comment} ${hexWord(instr.address)}: ${bytesStr}`
      );
    }

    lines.push("");
    const text = lines.join("\n");
    const exportName = fileName
      ? fileName.replace(/\.[^.]+$/, ".asm")
      : "disassembly.asm";
    downloadSource(text, exportName);
  }, [disassembly, syntaxProfile, startAddress, fileName, cpuDef.name]);

  return (
    <main
      className="force-dark flex flex-col h-screen overflow-hidden bg-[#0a0a1a] text-gray-200"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-[#2a2a4a] bg-[#0d0d20]">
        <h1 className="text-sm font-semibold tracking-wide text-gray-300">
          Retro Assembly Disassembler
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
        {/* File input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".bin,.rom,.hex,.com,.sys,.prg,.o,.obj"
          onChange={handleFileInput}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-0.5 text-sm rounded bg-[#2a2a4a] border border-[#3a3a5a] text-gray-300 hover:bg-[#3a3a5a] hover:text-white"
        >
          Load Binary...
        </button>
        {loadError && <span className="text-xs text-red-400">{loadError}</span>}

        {/* CPU selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 uppercase tracking-wider">CPU</span>
          <SingleSelectDropdown
            value={cpuId}
            onChange={(id) => handleCpuChange(id)}
            options={cpuOptions}
            preserveOrder
            ariaLabel="CPU"
            className="min-w-[9rem]"
          />
        </div>

        {/* Syntax selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 uppercase tracking-wider">Syntax</span>
          <SingleSelectDropdown
            value={syntaxVariant}
            onChange={(variant) => setSyntaxVariant(variant as SyntaxVariant)}
            options={syntaxOptions}
            preserveOrder
            ariaLabel="Syntax"
            className="min-w-[11rem]"
          />
        </div>

        {/* Start address */}
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-500 uppercase tracking-wider">Address</span>
          <span className="text-xs text-gray-500 font-mono">0x</span>
          <input
            type="text"
            value={startAddress}
            onChange={handleAddressChange}
            maxLength={4}
            className="w-14 bg-[#2a2a4a] text-gray-200 border border-[#3a3a5a] rounded px-1.5 py-0.5 text-sm font-mono text-center"
            placeholder="0000"
          />
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Export button */}
        <button
          onClick={handleExport}
          disabled={disassembly.length === 0}
          className="px-3 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-30 disabled:hover:bg-blue-600"
        >
          Export .asm
        </button>
      </div>

      {/* Disassembly panel */}
      <div className="flex-1 min-h-0 overflow-auto relative">
        {/* Drag overlay */}
        {dragging && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0a0a1a]/80 border-2 border-dashed border-blue-500 rounded">
            <span className="text-blue-400 text-sm">Drop binary file here</span>
          </div>
        )}

        {disassembly.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-gray-500 text-sm italic">
                {binaryData && binaryData.length === 0
                  ? "File is empty"
                  : "Load a binary file to begin disassembly"}
              </div>
              {!binaryData && (
                <div className="text-gray-600 text-xs mt-2">
                  Drag and drop or click &quot;Load Binary...&quot;
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="font-mono text-[11px] leading-4 p-2">
            {disassembly.map((instr) => (
              <div
                key={instr.address}
                className="flex items-center gap-1 px-1 rounded text-gray-300 hover:bg-[#2a2a4a]"
              >
                {/* Address */}
                <span className="text-blue-400 w-10 text-right shrink-0">
                  {hexWord(instr.address)}
                </span>
                {/* Bytes */}
                <span className="text-gray-500 w-20 shrink-0">
                  {instr.bytes.map(b => hexByte(b)).join(" ")}
                </span>
                {/* Mnemonic */}
                <span className="text-cyan-300 font-bold w-10 shrink-0">
                  {instr.mnemonic}
                </span>
                {/* Operands */}
                <span className="text-gray-200">
                  {formatForSyntax(instr.operands, syntaxProfile)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Status bar */}
      <footer className="flex items-center gap-4 px-4 py-1.5 border-t border-[#2a2a4a] bg-[#0d0d20] text-xs">
        {binaryData ? (
          <>
            <span className="text-gray-400">
              {fileName || "unnamed"}
              <span className="text-gray-600 ml-1">
                ({binaryData.length.toLocaleString()} bytes)
              </span>
            </span>
            <span className="text-gray-500">
              {disassembly.length.toLocaleString()} instructions
            </span>
            {binaryData.length > 100_000 && (
              <span className="text-yellow-400">
                (capped at 100,000)
              </span>
            )}
          </>
        ) : (
          <span className="text-gray-600">No file loaded</span>
        )}
        <span className="flex-1" />
        <span className="text-blue-400">{cpuDef.name}</span>
        <span className="text-gray-600">{syntaxProfile.label}</span>
      </footer>
    </main>
  );
}
