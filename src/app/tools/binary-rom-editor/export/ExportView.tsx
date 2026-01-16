"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { useToast } from "@/hooks/useToast";
import { useBinaryLibrary } from "@/hooks/binary-editor/useBinaryLibrary";
import type { BinaryDocument } from "@/lib/binary-editor/types";
import {
  type ExportFormat,
  type ExportOptions,
  EXPORT_FORMATS,
  exportBinary,
  downloadExport,
  type CArrayOptions,
  type CArrayDataType,
  type AssemblyOptions,
  type AssemblySyntax,
  type AssemblyNumberFormat,
  type IntelHexOptions,
  type SRecordOptions,
  type SRecordFormat,
} from "@/lib/binary-editor/export/formats";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";

// Format icons and colors for visual consistency with ImportHubView
interface FormatDisplay {
  icon: React.ReactNode;
  color: "cyan" | "pink" | "amber" | "violet";
}

const FORMAT_DISPLAY: Record<ExportFormat, FormatDisplay> = {
  binary: {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
        />
      </svg>
    ),
    color: "cyan",
  },
  "intel-hex": {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
      </svg>
    ),
    color: "pink",
  },
  "s-record": {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"
        />
      </svg>
    ),
    color: "amber",
  },
  "c-array": {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
        />
      </svg>
    ),
    color: "violet",
  },
  assembly: {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M4 6h16M4 12h8m-8 6h16"
        />
      </svg>
    ),
    color: "pink",
  },
};

function getFormatColorClasses(color: "cyan" | "pink" | "amber" | "violet", isSelected: boolean) {
  const colors = {
    cyan: isSelected
      ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
      : "border-retro-grid/30 text-retro-cyan/70 hover:border-retro-cyan/50",
    pink: isSelected
      ? "border-retro-pink bg-retro-pink/10 text-retro-pink"
      : "border-retro-grid/30 text-retro-pink/70 hover:border-retro-pink/50",
    amber: isSelected
      ? "border-retro-amber bg-retro-amber/10 text-retro-amber"
      : "border-retro-grid/30 text-retro-amber/70 hover:border-retro-amber/50",
    violet: isSelected
      ? "border-retro-violet bg-retro-violet/10 text-retro-violet"
      : "border-retro-grid/30 text-retro-violet/70 hover:border-retro-violet/50",
  };
  return colors[color];
}

// Default options for each format
function getDefaultCArrayOptions(name: string): CArrayOptions {
  return {
    arrayName: name.replace(/[^a-zA-Z0-9_]/g, "_") || "rom_data",
    dataType: "uint8_t",
    bytesPerLine: 16,
    uppercase: true,
    includeSize: true,
    usePragmaOnce: false,
    includeGuards: true,
    includeTimestamp: true,
    addConst: true,
    useConstexpr: false,
  };
}

function getDefaultAssemblyOptions(name: string): AssemblyOptions {
  return {
    label: name.replace(/[^a-zA-Z0-9_]/g, "_") || "rom_data",
    syntax: "generic",
    numberFormat: "hex",
    bytesPerLine: 16,
    uppercase: true,
    includeSize: true,
    includeComments: true,
    startAddress: 0,
  };
}

function getDefaultIntelHexOptions(): IntelHexOptions {
  return {
    startAddress: 0,
    bytesPerLine: 16,
  };
}

function getDefaultSRecordOptions(): SRecordOptions {
  return {
    format: "S19",
    startAddress: 0,
    bytesPerLine: 16,
  };
}

// File name utilities
function getSuggestedFilename(name: string): string {
  return name.replace(/\.[^.]+$/, ""); // Remove existing extension
}

/**
 * Export View for Binary ROM Editor
 * Allows exporting binary data in various formats
 */
export function ExportView() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const { getById, loadCharacterRom } = useBinaryLibrary();

  // Document state
  const [document, setDocument] = useState<BinaryDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Export format state
  const [format, setFormat] = useState<ExportFormat>("binary");
  const [filename, setFilename] = useState("");

  // Format-specific options
  const [cArrayOptions, setCArrayOptions] = useState<CArrayOptions>(
    getDefaultCArrayOptions("")
  );
  const [assemblyOptions, setAssemblyOptions] = useState<AssemblyOptions>(
    getDefaultAssemblyOptions("")
  );
  const [intelHexOptions, setIntelHexOptions] = useState<IntelHexOptions>(
    getDefaultIntelHexOptions()
  );
  const [sRecordOptions, setSRecordOptions] = useState<SRecordOptions>(
    getDefaultSRecordOptions()
  );

  // Export state
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  // Get document ID from URL
  const id = searchParams.get("id");

  // Load document on mount
  useEffect(() => {
    async function loadDocument() {
      if (!id) {
        setError("No document ID provided");
        setLoading(false);
        return;
      }

      try {
        // Check if this is a character ROM (IDs start with 'char-')
        let doc: BinaryDocument | null = null;
        if (id.startsWith("char-")) {
          const charSetId = id.replace("char-", "");
          doc = await loadCharacterRom(charSetId);
        } else {
          doc = await getById(id);
        }

        if (!doc) {
          setError("Document not found");
        } else {
          setDocument(doc);
          // Initialize filename from document name
          const baseName = getSuggestedFilename(doc.name);
          setFilename(baseName);
          setCArrayOptions(getDefaultCArrayOptions(baseName));
          setAssemblyOptions(getDefaultAssemblyOptions(baseName));
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load document");
      } finally {
        setLoading(false);
      }
    }

    loadDocument();
  }, [id, getById, loadCharacterRom]);

  // Update filename extension when format changes
  useEffect(() => {
    if (filename) {
      const baseName = filename.replace(/\.(bin|rom|hex|ihex|srec|s19|s28|s37|h|c|asm|s|inc)$/i, "");
      const formatInfo = EXPORT_FORMATS.find((f) => f.id === format);
      const ext = formatInfo?.extensions[0] || ".bin";
      setFilename(baseName + ext);
    }
  }, [format]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle export
  const handleExport = useCallback(async () => {
    if (!document) return;

    setExporting(true);
    try {
      const exportOptions: ExportOptions = {
        format,
        fileName: filename.replace(/\.[^.]+$/, ""), // Remove extension for exportBinary
        cArray: cArrayOptions,
        assembly: assemblyOptions,
        intelHex: intelHexOptions,
        sRecord: sRecordOptions,
      };

      const result = exportBinary(document.data, exportOptions);
      downloadExport(result);
      showToast(`Exported ${result.fileName}`, "success");
    } catch (e) {
      console.error("Export failed:", e);
      showToast("Export failed", "error");
    } finally {
      setExporting(false);
    }
  }, [document, format, filename, cArrayOptions, assemblyOptions, intelHexOptions, sRecordOptions, showToast]);

  // Copy to clipboard (for text formats)
  const handleCopyToClipboard = useCallback(async () => {
    if (!document) return;

    try {
      const exportOptions: ExportOptions = {
        format,
        fileName: "clipboard",
        cArray: cArrayOptions,
        assembly: assemblyOptions,
        intelHex: intelHexOptions,
        sRecord: sRecordOptions,
      };

      const result = exportBinary(document.data, exportOptions);

      if (result.isText && typeof result.data === "string") {
        await navigator.clipboard.writeText(result.data);
        setCopied(true);
        showToast("Copied to clipboard", "success");
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (e) {
      console.error("Copy failed:", e);
      showToast("Failed to copy to clipboard", "error");
    }
  }, [document, format, cArrayOptions, assemblyOptions, intelHexOptions, sRecordOptions, showToast]);

  // Check if current format produces text output
  const isTextFormat = format !== "binary";

  // Preview data with line numbers
  const previewLines = useMemo((): { lines: string[]; hasMore: boolean; totalLines: number } => {
    if (!document) return { lines: [], hasMore: false, totalLines: 0 };

    try {
      const exportOptions: ExportOptions = {
        format,
        fileName: "preview",
        cArray: cArrayOptions,
        assembly: assemblyOptions,
        intelHex: intelHexOptions,
        sRecord: sRecordOptions,
      };

      const result = exportBinary(document.data, exportOptions);

      if (result.isText && typeof result.data === "string") {
        // Show first ~30 lines for text formats
        const allLines = result.data.split("\n");
        const lines = allLines.slice(0, 30);
        const hasMore = allLines.length > 30;
        return { lines, hasMore, totalLines: allLines.length };
      } else if (result.data instanceof Uint8Array) {
        // Show hex dump for binary
        const bytes = result.data.slice(0, 256);
        const lines: string[] = [];
        for (let i = 0; i < bytes.length; i += 16) {
          const hex = Array.from(bytes.slice(i, Math.min(i + 16, bytes.length)))
            .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
            .join(" ");
          lines.push(`${i.toString(16).padStart(4, "0").toUpperCase()}: ${hex}`);
        }
        const hasMore = result.data.length > 256;
        return { lines, hasMore, totalLines: Math.ceil(result.data.length / 16) };
      }
      return { lines: [], hasMore: false, totalLines: 0 };
    } catch {
      return { lines: ["Preview not available"], hasMore: false, totalLines: 1 };
    }
  }, [document, format, cArrayOptions, assemblyOptions, intelHexOptions, sRecordOptions]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col safe-top">
        <Header />
        <main className="flex-1 flex items-center justify-center bg-retro-dark">
          <div className="flex flex-col items-center gap-4">
            <svg
              className="animate-spin h-8 w-8 text-retro-cyan"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <p className="text-gray-400">Loading document...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen flex flex-col safe-top">
        <Header />
        <main className="flex-1 flex items-center justify-center bg-retro-dark">
          <div className="flex flex-col items-center gap-4 text-center">
            <svg
              className="w-16 h-16 text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <h2 className="text-lg font-medium text-red-400">{error}</h2>
            <Link
              href="/tools/binary-rom-editor"
              className="text-sm text-retro-cyan hover:text-retro-pink transition-colors"
            >
              Return to Library
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark">
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* Header */}
          <div className="mb-8">
            <Link
              href={`/tools/binary-rom-editor/edit?id=${id}`}
              className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-retro-cyan transition-colors mb-4"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Editor
            </Link>
            <h1 className="text-2xl font-bold text-white mb-2">Export Binary Data</h1>
            <p className="text-gray-400">
              Export &quot;{document?.name}&quot; ({formatFileSize(document?.data.length || 0)}) in your preferred format
            </p>
          </div>

          {/* Main content grid */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Left column: Format selection */}
            <div className="lg:col-span-1">
              <div className="card-retro p-4 space-y-4">
                <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Export Format</h2>

                <div className="space-y-2">
                  {EXPORT_FORMATS.map((f) => {
                    const display = FORMAT_DISPLAY[f.id];
                    const isSelected = format === f.id;
                    const colorClasses = getFormatColorClasses(display.color, isSelected);

                    return (
                      <button
                        key={f.id}
                        onClick={() => setFormat(f.id)}
                        className={`w-full text-left p-3 rounded border transition-colors ${colorClasses}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={isSelected ? "" : "opacity-60"}>{display.icon}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className={`text-sm font-medium ${isSelected ? "text-white" : "text-gray-300"}`}>
                                {f.name}
                              </span>
                              <span className="text-xs text-gray-500">{f.extensions[0]}</span>
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5 truncate">{f.description}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Center column: Options */}
            <div className="lg:col-span-1">
              <div className="card-retro p-4 space-y-4">
                <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Options</h2>

                {/* Filename */}
                <div>
                  <label className="block text-xs text-gray-400 mb-1">File Name</label>
                  <input
                    type="text"
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
                  />
                </div>

                {/* Format-specific options */}
                {format === "c-array" && (
                  <CArrayOptionsPanel
                    options={cArrayOptions}
                    onChange={setCArrayOptions}
                  />
                )}

                {format === "assembly" && (
                  <AssemblyOptionsPanel
                    options={assemblyOptions}
                    onChange={setAssemblyOptions}
                  />
                )}

                {format === "intel-hex" && (
                  <IntelHexOptionsPanel
                    options={intelHexOptions}
                    onChange={setIntelHexOptions}
                  />
                )}

                {format === "s-record" && (
                  <SRecordOptionsPanel
                    options={sRecordOptions}
                    onChange={setSRecordOptions}
                  />
                )}

                {/* Export button */}
                <div className="pt-4 border-t border-retro-grid/30">
                  <Button
                    variant="cyan"
                    onClick={handleExport}
                    disabled={exporting || !document}
                    className="w-full"
                  >
                    {exporting ? "Exporting..." : "Export File"}
                  </Button>
                </div>
              </div>
            </div>

            {/* Right column: Preview */}
            <div className="lg:col-span-1">
              <div className="card-retro p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Preview</h2>
                  {isTextFormat && (
                    <button
                      onClick={handleCopyToClipboard}
                      className="flex items-center gap-1.5 px-2 py-1 text-xs text-gray-400 hover:text-retro-cyan transition-colors"
                      title="Copy to clipboard"
                    >
                      {copied ? (
                        <>
                          <svg className="w-3.5 h-3.5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span className="text-green-400">Copied!</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                            />
                          </svg>
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="bg-black/50 rounded overflow-hidden max-h-[400px] overflow-y-auto">
                  <div className="flex">
                    {/* Line numbers */}
                    <div className="flex-shrink-0 px-2 py-3 bg-black/30 border-r border-retro-grid/20 select-none">
                      {previewLines.lines.map((_, idx) => (
                        <div key={idx} className="font-mono text-xs text-gray-600 text-right pr-1 leading-[1.4]">
                          {idx + 1}
                        </div>
                      ))}
                      {previewLines.hasMore && (
                        <div className="font-mono text-xs text-gray-600 text-right pr-1 leading-[1.4]">...</div>
                      )}
                    </div>
                    {/* Code content */}
                    <div className="flex-1 px-3 py-3 overflow-x-auto">
                      {previewLines.lines.map((line, idx) => (
                        <div key={idx} className="font-mono text-xs text-retro-cyan whitespace-pre leading-[1.4]">
                          {line || " "}
                        </div>
                      ))}
                      {previewLines.hasMore && (
                        <div className="font-mono text-xs text-gray-500 leading-[1.4]">
                          ... {previewLines.totalLines - 30} more lines
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <div>
                    <p>File size: {formatFileSize(document?.data.length || 0)}</p>
                    <p>Format: {EXPORT_FORMATS.find((f) => f.id === format)?.name}</p>
                  </div>
                  {previewLines.totalLines > 0 && (
                    <p className="text-gray-600">{previewLines.totalLines} lines</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

// =============================================================================
// Options Panels
// =============================================================================

interface CArrayOptionsPanelProps {
  options: CArrayOptions;
  onChange: (options: CArrayOptions) => void;
}

function CArrayOptionsPanel({ options, onChange }: CArrayOptionsPanelProps) {
  const dataTypeOptions = [
    { value: "uint8_t", label: "uint8_t" },
    { value: "unsigned char", label: "unsigned char" },
    { value: "char", label: "char" },
    { value: "uint16_t", label: "uint16_t" },
    { value: "uint32_t", label: "uint32_t" },
  ];

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs text-gray-400 mb-1">Array Name</label>
        <input
          type="text"
          value={options.arrayName || ""}
          onChange={(e) => onChange({ ...options, arrayName: e.target.value })}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Data Type</label>
        <SingleSelectDropdown
          options={dataTypeOptions}
          value={options.dataType || "uint8_t"}
          onChange={(value) => onChange({ ...options, dataType: value as CArrayDataType })}
          placeholder="Select type"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <input
          type="number"
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onChange={(e) => onChange({ ...options, bytesPerLine: parseInt(e.target.value) || 16 })}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Uppercase Hex</span>
        <ToggleSwitch
          checked={options.uppercase !== false}
          onChange={(checked) => onChange({ ...options, uppercase: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Include Size Constant</span>
        <ToggleSwitch
          checked={options.includeSize !== false}
          onChange={(checked) => onChange({ ...options, includeSize: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Use #pragma once</span>
        <ToggleSwitch
          checked={options.usePragmaOnce === true}
          onChange={(checked) => onChange({ ...options, usePragmaOnce: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Add const qualifier</span>
        <ToggleSwitch
          checked={options.addConst !== false}
          onChange={(checked) => onChange({ ...options, addConst: checked })}
        />
      </div>
    </div>
  );
}

interface AssemblyOptionsPanelProps {
  options: AssemblyOptions;
  onChange: (options: AssemblyOptions) => void;
}

function AssemblyOptionsPanel({ options, onChange }: AssemblyOptionsPanelProps) {
  const syntaxOptions = [
    { value: "generic", label: "Generic (.byte)" },
    { value: "intel", label: "Intel (db)" },
    { value: "motorola", label: "Motorola (dc.b)" },
    { value: "6502", label: "6502 (.byte)" },
    { value: "z80", label: "Z80 (db)" },
  ];

  const numberFormatOptions = [
    { value: "hex", label: "Hexadecimal" },
    { value: "decimal", label: "Decimal" },
    { value: "binary", label: "Binary" },
  ];

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs text-gray-400 mb-1">Label Name</label>
        <input
          type="text"
          value={options.label || ""}
          onChange={(e) => onChange({ ...options, label: e.target.value })}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Assembly Syntax</label>
        <SingleSelectDropdown
          options={syntaxOptions}
          value={options.syntax || "generic"}
          onChange={(value) => onChange({ ...options, syntax: value as AssemblySyntax })}
          placeholder="Select syntax"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Number Format</label>
        <SingleSelectDropdown
          options={numberFormatOptions}
          value={options.numberFormat || "hex"}
          onChange={(value) => onChange({ ...options, numberFormat: value as AssemblyNumberFormat })}
          placeholder="Select format"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <input
          type="number"
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onChange={(e) => onChange({ ...options, bytesPerLine: parseInt(e.target.value) || 16 })}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Start Address (Hex)</label>
        <input
          type="text"
          value={(options.startAddress || 0).toString(16).toUpperCase()}
          onChange={(e) => {
            const val = parseInt(e.target.value, 16);
            if (!isNaN(val)) {
              onChange({ ...options, startAddress: val });
            }
          }}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Uppercase Hex</span>
        <ToggleSwitch
          checked={options.uppercase !== false}
          onChange={(checked) => onChange({ ...options, uppercase: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Include Size Label</span>
        <ToggleSwitch
          checked={options.includeSize !== false}
          onChange={(checked) => onChange({ ...options, includeSize: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Include Address Comments</span>
        <ToggleSwitch
          checked={options.includeComments !== false}
          onChange={(checked) => onChange({ ...options, includeComments: checked })}
        />
      </div>
    </div>
  );
}

interface IntelHexOptionsPanelProps {
  options: IntelHexOptions;
  onChange: (options: IntelHexOptions) => void;
}

function IntelHexOptionsPanel({ options, onChange }: IntelHexOptionsPanelProps) {
  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs text-gray-400 mb-1">Start Address (Hex)</label>
        <input
          type="text"
          value={(options.startAddress || 0).toString(16).toUpperCase()}
          onChange={(e) => {
            const val = parseInt(e.target.value, 16);
            if (!isNaN(val)) {
              onChange({ ...options, startAddress: val });
            }
          }}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <input
          type="number"
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onChange={(e) => onChange({ ...options, bytesPerLine: parseInt(e.target.value) || 16 })}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <p className="text-xs text-gray-500 mt-2">
        Intel HEX is a text format for representing binary data. It&apos;s commonly used for programming EPROMs and microcontrollers.
      </p>
    </div>
  );
}

interface SRecordOptionsPanelProps {
  options: SRecordOptions;
  onChange: (options: SRecordOptions) => void;
}

function SRecordOptionsPanel({ options, onChange }: SRecordOptionsPanelProps) {
  const formatOptions = [
    { value: "S19", label: "S19 (16-bit address)" },
    { value: "S28", label: "S28 (24-bit address)" },
    { value: "S37", label: "S37 (32-bit address)" },
  ];

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs text-gray-400 mb-1">S-Record Format</label>
        <SingleSelectDropdown
          options={formatOptions}
          value={options.format || "S19"}
          onChange={(value) => onChange({ ...options, format: value as SRecordFormat })}
          placeholder="Select format"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Start Address (Hex)</label>
        <input
          type="text"
          value={(options.startAddress || 0).toString(16).toUpperCase()}
          onChange={(e) => {
            const val = parseInt(e.target.value, 16);
            if (!isNaN(val)) {
              onChange({ ...options, startAddress: val });
            }
          }}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <input
          type="number"
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onChange={(e) => onChange({ ...options, bytesPerLine: parseInt(e.target.value) || 16 })}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      <p className="text-xs text-gray-500 mt-2">
        Motorola S-Record is a file format for storing binary data. Choose the format based on your target address space.
      </p>
    </div>
  );
}
