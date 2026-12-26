"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ToolLayout } from "@/layout/ToolLayout";
import { EditorStatusBar } from "@/core/editor/sections/EditorStatusBar";
import type { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { useResizeObserver } from "@/core/hooks/useResizeObserver";
import { useVirtualScroll } from "@/core/hooks/useVirtualScroll";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus, getCpu } from "@/tools/ide/lib/cpu/registry";
import type { DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";
import type { SyntaxProfile, SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import { downloadSource } from "@/tools/ide/lib/persistence";
import { readFileBytes } from "@/tools/ide/lib/read-file";
import {
  asmFileName,
  disassembleBinary,
  exportAsm,
  labelFor,
  labelTargets,
  operandsFor,
  ADDRESS_SPACE,
  parseAddress,
} from "@/tools/ide/lib/disassembler/disassembly";
import { useDisassemblerAgentTools } from "@/tools/ide/views/disassembler/useDisassemblerAgentTools";
import { useFileDrop } from "@/core/hooks/useFileDrop";
import { CONTAINER_LABELS, openContainer, type OpenedBinary } from "@/tools/ide/lib/disassembler/containers";
import { errorMessage } from "@/core/lib/errors";

// Ensure CPUs are registered on load
registerAllCpus();

/** A row of the listing: the line height its text is set in. */
const ROW_HEIGHT = 16;
/** How tall the listing is taken to be until it has been measured. */
const UNMEASURED_HEIGHT = 640;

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
  /** What kind of file the binary came out of, and what that file said of it. */
  const [opened, setOpened] = useState<Pick<OpenedBinary, "container" | "address" | "entry">>({ container: "raw", address: null, entry: null });
  /** Whether the places the listing jumps to are given names. */
  const [showLabels, setShowLabels] = useState(false);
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
  const disassembly: DisassembledInstruction[] = useMemo(
    () => (binaryData ? disassembleBinary(binaryData, cpuDef, parseAddress(startAddress)) : []),
    [binaryData, cpuDef, startAddress],
  );

  // The addresses within the listing that its jumps, calls and branches go to.
  const labels = useMemo(() => (showLabels ? labelTargets(disassembly, cpuDef.id) : undefined), [showLabels, disassembly, cpuDef.id]);

  /*
   * The listing's rows: an instruction each, and a line of its own for each
   * label. Only those in sight are drawn. A 32 KB ROM is tens of thousands of
   * them, and every one was built before anything was shown.
   */
  const rows = useMemo(
    () => disassembly.flatMap((instr): ({ label: number } | { instr: DisassembledInstruction })[] => (labels?.has(instr.address) ? [{ label: instr.address }, { instr }] : [{ instr }])),
    [disassembly, labels],
  );
  const { ref: listRef, size: listSize } = useResizeObserver<HTMLDivElement>();
  const { virtualItems, totalHeight, onScroll } = useVirtualScroll({
    itemCount: rows.length,
    itemHeight: ROW_HEIGHT,
    // Before it has been measured, a screen's worth.
    containerHeight: listSize.height > 0 ? listSize.height : UNMEASURED_HEIGHT,
    overscan: 12,
    containerRef: listRef,
  });

  /**
   * Open a file as what it is: its bytes out of their wrapping, at the address
   * the file gives where it gives one. Returns why it could not be read, and
   * the page is then as it was.
   */
  const openBinary = useCallback((name: string, data: Uint8Array): string | null => {
    let file: OpenedBinary;
    try {
      file = openContainer(name, data);
    } catch (e) {
      const reason = errorMessage(e);
      setLoadError(reason);
      return reason;
    }
    setLoadError(null);
    setBinaryData(file.bytes);
    setFileName(name);
    setOpened({ container: file.container, address: file.address, entry: file.entry });
    // The file's address, where it has one. It stays the reader's to change.
    if (file.address !== null) setStartAddress(hexWord(file.address & 0xffff));
    return null;
  }, []);

  // File loading
  const loadFile = useCallback((file: File) => {
    setLoadError(null);
    readFileBytes(file).then(
      (data) => openBinary(file.name, data),
      (e: Error) => setLoadError(e.message),
    );
  }, [openBinary]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
    // Reset so same file can be re-selected
    e.target.value = "";
  }, [loadFile]);

  const handleDropped = useCallback((files: FileList) => loadFile(files[0]!), [loadFile]);
  const { isDragging: dragging, dropHandlers } = useFileDrop({ onFiles: handleDropped });

  // Address input — only accept hex chars
  const changeAddress = useCallback((text: string) => {
    setStartAddress(text.replace(/[^0-9A-Fa-f]/g, "").slice(0, 4));
  }, []);

  const handleAddressChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    changeAddress(e.target.value);
  }, [changeAddress]);

  // Export as .asm
  const handleExport = useCallback(() => {
    if (disassembly.length === 0) return;
    const text = exportAsm({
      instructions: disassembly,
      profile: syntaxProfile,
      address: parseAddress(startAddress),
      fileName,
      cpuName: cpuDef.name,
      labels,
    });
    downloadSource(text, asmFileName(fileName));
  }, [disassembly, syntaxProfile, startAddress, fileName, cpuDef.name, labels]);

  useDisassemblerAgentTools({
    binary: binaryData,
    fileName,
    cpu: cpuDef,
    profile: syntaxProfile,
    address: startAddress,
    container: opened.container,
    entry: opened.entry,
    loadError,
    labels,
    instructions: disassembly,
    openBinary,
    changeCpu: handleCpuChange,
    changeSyntax: setSyntaxVariant,
    changeAddress,
    changeLabels: setShowLabels,
  });

  /**
   * Toolbar entries.
   *
   * Load and Export are the two whole-document actions. The CPU, syntax and
   * address controls stay in a strip below, where they keep their wrap
   * behaviour on a narrow screen.
   */
  const toolbarItems: ToolbarItem[] = [
    {
      type: "custom",
      id: "load-binary",
      label: "Load binary",
      width: 130,
      priority: 3,
      content: (
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-1 text-xs rounded bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 hover:text-text-primary transition-colors"
        >
          Load Binary...
        </button>
      ),
    },
    { type: "separator", id: "sep-export" },
    {
      type: "custom",
      id: "export-asm",
      label: "Export .asm",
      width: 110,
      priority: 2,
      content: (
        <button
          onClick={handleExport}
          disabled={disassembly.length === 0}
          className="px-3 py-1 rounded text-xs font-medium bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50 hover:bg-retro-cyan/30 transition-colors disabled:opacity-30 disabled:hover:bg-retro-cyan/20"
        >
          Export .asm
        </button>
      ),
    },
  ];

  return (
    <ToolLayout
      title="Disassembler"
      toolName="Disassembler"
      toolNameShort="Disasm"
      toolbar={toolbarItems}
    >
      <div
        className="h-full flex flex-col min-h-0"
        {...dropHandlers}
      >
        {/* CPU / syntax / address. Wraps rather than collapsing. */}
        <div className="flex flex-wrap items-center gap-3 px-4 py-2 border-b border-retro-grid/50 bg-retro-navy/50">
          <input
            ref={fileInputRef}
            type="file"
            accept=".bin,.rom,.hex,.s19,.srec,.com,.cmd,.sys,.prg,.o,.obj"
            onChange={handleFileInput}
            className="hidden"
          />
          {loadError && <span className="text-xs text-status-error">{loadError}</span>}

          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted uppercase tracking-wider">CPU</span>
            <SingleSelectDropdown
              value={cpuId}
              onChange={(id) => handleCpuChange(id)}
              options={cpuOptions}
              preserveOrder
              ariaLabel="CPU"
              className="min-w-[9rem]"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted uppercase tracking-wider">Syntax</span>
            <SingleSelectDropdown
              value={syntaxVariant}
              onChange={(variant) => setSyntaxVariant(variant as SyntaxVariant)}
              options={syntaxOptions}
              preserveOrder
              ariaLabel="Syntax"
              className="min-w-[11rem]"
            />
          </div>

          <div className="flex items-center gap-1">
            <span className="text-xs text-text-muted uppercase tracking-wider">Address</span>
            <span className="text-xs text-text-muted font-mono">0x</span>
            <input
              type="text"
              value={startAddress}
              onChange={handleAddressChange}
              maxLength={4}
              className="w-14 bg-retro-grid/30 text-text-primary border border-retro-grid/50 rounded px-1.5 py-0.5 text-sm font-mono text-center"
              placeholder="0000"
            />
          </div>

          {/* Names for the places the listing jumps to, in the listing and the export. */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted uppercase tracking-wider">Labels</span>
            <ToggleSwitch checked={showLabels} onChange={setShowLabels} aria-label="Labels" />
          </div>
        </div>

        {/* Disassembly panel */}
        <div ref={listRef} onScroll={onScroll} className="flex-1 min-h-0 overflow-auto relative">
          {/* Drag overlay */}
          {dragging && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-retro-dark/80 border-2 border-dashed border-retro-cyan rounded">
              <span className="text-retro-cyan text-sm">Drop binary file here</span>
            </div>
          )}

          {disassembly.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="text-text-muted text-sm italic">
                  {binaryData && binaryData.length === 0
                    ? "File is empty"
                    : "Load a binary file to begin disassembly"}
                </div>
                {!binaryData && (
                  <div className="text-text-muted text-xs mt-2">
                    Drag and drop or click &quot;Load Binary...&quot;
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="font-mono text-[11px] leading-4 p-2">
              {/* As tall as every row, so the scroll bar is the whole listing's; only the rows in sight are drawn. */}
              <div style={{ height: totalHeight, position: "relative" }}>
                {virtualItems.map(({ index, top }) => {
                  const row = rows[index]!;
                  if ("label" in row) {
                    return (
                      <div key={`label-${row.label}`} data-row className="absolute inset-x-0 px-1 text-retro-amber-text" style={{ top, height: ROW_HEIGHT }}>
                        {labelFor(row.label)}:
                      </div>
                    );
                  }
                  const { instr } = row;
                  return (
                    <div
                      key={instr.address}
                      data-row
                      className="absolute inset-x-0 flex items-center gap-1 px-1 rounded text-text-secondary hover:bg-retro-purple/30"
                      style={{ top, height: ROW_HEIGHT }}
                    >
                      {/* Address */}
                      <span className="text-status-info w-10 text-right shrink-0">
                        {hexWord(instr.address)}
                      </span>
                      {/* Bytes */}
                      <span className="text-text-muted w-20 shrink-0">
                        {instr.bytes.map(b => hexByte(b)).join(" ")}
                      </span>
                      {/* Mnemonic */}
                      <span className="text-retro-cyan font-bold w-10 shrink-0">
                        {instr.mnemonic}
                      </span>
                      {/* Operands */}
                      <span className="text-text-primary">
                        {operandsFor(instr, syntaxProfile, labels)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <EditorStatusBar
          layout="spread"
          leftSlot={
            <div className="flex items-center gap-4 text-xs">
              {binaryData ? (
                <>
                  <span className="text-text-muted">
                    {fileName || "unnamed"}
                    <span className="text-text-muted ml-1">
                      ({binaryData.length.toLocaleString()} bytes)
                    </span>
                  </span>
                  <span className="text-text-muted">
                    {disassembly.length.toLocaleString()} instructions
                  </span>
                  {/* What kind of file it came out of, and what the file said of where it goes. */}
                  {opened.container !== "raw" && (
                    <span className="text-text-muted">
                      {CONTAINER_LABELS[opened.container]}
                      {opened.address !== null && `, loads at ${hexWord(opened.address & 0xffff)}`}
                      {opened.entry !== null && `, starts at ${hexWord(opened.entry)}`}
                    </span>
                  )}
                  {binaryData.length > ADDRESS_SPACE && (
                    <span className="text-status-warn">Only the first 64 KB is listed: that is all a 16-bit address reaches.</span>
                  )}
                </>
              ) : (
                <span className="text-text-muted">No file loaded</span>
              )}
            </div>
          }
          rightSlot={
            <div className="flex items-center gap-4 text-xs">
              <span className="text-retro-cyan">{cpuDef.name}</span>
              <span className="text-text-muted">{syntaxProfile.label}</span>
            </div>
          }
        />
      </div>
    </ToolLayout>
  );
}
