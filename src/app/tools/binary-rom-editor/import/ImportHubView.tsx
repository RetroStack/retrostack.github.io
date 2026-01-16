/**
 * Binary Editor - Import Hub View
 *
 * Selection page for choosing import format.
 * Supports file upload with format auto-detection or manual selection.
 * Integrates with library navigation for seamless return flow.
 *
 * @module app/tools/binary-rom-editor/import/ImportHubView
 */
"use client";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { NeonText } from "@/components/effects/NeonText";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { useEditorReturn } from "@/hooks/binary-editor/useEditorReturn";
import {
  type ImportFormat,
  IMPORT_FORMATS,
  importFile,
  type ImportResult,
} from "@/lib/binary-editor/import/formats";
import { indexedDBDocumentStorage } from "@/lib/binary-editor/storage/storage";
import type { BinaryDocument, BinaryDocumentMetadata } from "@/lib/binary-editor/types";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";

interface FormatOption {
  id: ImportFormat;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: "cyan" | "pink" | "amber" | "violet";
}

const FORMAT_OPTIONS: FormatOption[] = [
  {
    id: "auto",
    title: "Auto-Detect",
    description: "Automatically detect the file format based on content and extension.",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
        />
      </svg>
    ),
    color: "cyan",
  },
  {
    id: "binary",
    title: "Binary File",
    description: "Raw binary data (.bin, .rom, .raw)",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
  {
    id: "intel-hex",
    title: "Intel HEX",
    description: "Intel HEX format for EPROMs and microcontrollers (.hex, .ihex)",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
  {
    id: "s-record",
    title: "Motorola S-Record",
    description: "Motorola S-record format for embedded systems (.srec, .s19)",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
  {
    id: "c-array",
    title: "C/C++ Array",
    description: "C/C++ source code with byte array declaration (.c, .h)",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
  {
    id: "assembly",
    title: "Assembly Data",
    description: "Assembly source with data directives (.asm, .s)",
    icon: (
      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M4 6h16M4 12h8m-8 6h16"
        />
      </svg>
    ),
    color: "amber",
  },
];

const colorClasses = {
  cyan: {
    border: "border-retro-cyan/50",
    borderHover: "hover:border-retro-cyan",
    bg: "hover:bg-retro-cyan/5",
    icon: "text-retro-cyan",
    iconBg: "bg-retro-cyan/20",
    selected: "border-retro-cyan bg-retro-cyan/10",
  },
  pink: {
    border: "border-retro-pink/50",
    borderHover: "hover:border-retro-pink",
    bg: "hover:bg-retro-pink/5",
    icon: "text-retro-pink",
    iconBg: "bg-retro-pink/20",
    selected: "border-retro-pink bg-retro-pink/10",
  },
  amber: {
    border: "border-retro-amber/50",
    borderHover: "hover:border-retro-amber",
    bg: "hover:bg-retro-amber/5",
    icon: "text-retro-amber",
    iconBg: "bg-retro-amber/20",
    selected: "border-retro-amber bg-retro-amber/10",
  },
  violet: {
    border: "border-retro-violet/50",
    borderHover: "hover:border-retro-violet",
    bg: "hover:bg-retro-violet/5",
    icon: "text-retro-violet",
    iconBg: "bg-retro-violet/20",
    selected: "border-retro-violet bg-retro-violet/10",
  },
};

/**
 * Import Hub - Selection page for choosing import format
 */
export function ImportHubView() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const { backUrl, backLabel } = useEditorReturn();

  const [selectedFormat, setSelectedFormat] = useState<ImportFormat>("auto");
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [editableName, setEditableName] = useState<string>("");
  const [importSuccess, setImportSuccess] = useState(false);

  // Handle file selection
  const handleFileSelect = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setIsImporting(true);
      setError(null);
      setImportResult(null);
      setImportSuccess(false);

      try {
        const result = await importFile(file, selectedFormat);
        setImportResult(result);
        // Set editable name from result or filename
        const baseName = result.name || result.fileName?.replace(/\.[^.]+$/, "") || "Imported";
        setEditableName(baseName);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to parse file");
      } finally {
        setIsImporting(false);
      }
    },
    [selectedFormat]
  );

  // Handle import confirmation
  const handleImport = useCallback(async () => {
    if (!importResult) return;

    setIsImporting(true);
    setError(null);

    try {
      // Use editable name or fallback
      const docName = editableName.trim() || importResult.name || importResult.fileName?.replace(/\.[^.]+$/, "") || "Imported";
      const docId = crypto.randomUUID();

      // Add tag based on import format
      const tags: string[] = [];
      if (importResult.format !== "binary") {
        tags.push(`imported-${importResult.format}`);
      }

      const metadata: BinaryDocumentMetadata = {
        id: docId,
        name: docName,
        fileName: importResult.fileName || `${docName}.bin`,
        fileSize: importResult.data.length,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        origin: "uploaded",
        source: "yourself",
        description: importResult.startAddress !== undefined
          ? `Imported from ${importResult.format} (address: 0x${importResult.startAddress.toString(16)})`
          : `Imported from ${importResult.format}`,
        tags: tags.length > 0 ? tags : undefined,
      };

      // Create binary document
      const doc: BinaryDocument = {
        id: docId,
        name: metadata.name,
        data: importResult.data,
        metadata,
        regions: [],
        bookmarks: [],
      };

      // Save to storage
      await indexedDBDocumentStorage.saveDocument(doc);
      showToast(`Imported "${metadata.name}" (${formatFileSize(importResult.data.length)})`, "success");
      setImportSuccess(true);
      setIsImporting(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save document");
      setIsImporting(false);
    }
  }, [importResult, editableName, showToast]);

  // Handle cancel/reset
  const handleReset = useCallback(() => {
    setImportResult(null);
    setError(null);
    setEditableName("");
    setImportSuccess(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  // Get accept attribute for file input based on format
  const getAcceptAttribute = useCallback(() => {
    if (selectedFormat === "auto") {
      return undefined;
    }
    const format = IMPORT_FORMATS.find((f) => f.id === selectedFormat);
    return format?.extensions.join(",");
  }, [selectedFormat]);

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container size="default">
          {/* Page header */}
          <div className="mb-8">
            <Link
              href={backUrl}
              className="text-xs text-gray-500 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
            >
              <svg
                className="w-3 h-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              {backLabel}
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">Import Binary</NeonText>
            </h1>
            <p className="text-gray-400 mt-2">
              Import binary data from various file formats
            </p>
          </div>

          {/* Import result view */}
          {importResult && (
            <div className="max-w-2xl mx-auto mb-8">
              <div className="card-retro p-6">
                {importSuccess ? (
                  /* Success state */
                  <>
                    <div className="text-center py-4">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/20 flex items-center justify-center">
                        <svg className="w-8 h-8 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                      <h2 className="text-lg font-medium text-white mb-2">Import Successful!</h2>
                      <p className="text-sm text-gray-400">
                        &quot;{editableName}&quot; has been added to your library
                      </p>
                    </div>
                    <div className="mt-6 flex justify-center gap-3">
                      <Button variant="ghost" onClick={handleReset}>
                        Import Another
                      </Button>
                      <Button variant="cyan" onClick={() => router.push("/tools/binary-rom-editor")}>
                        Go to Library
                      </Button>
                    </div>
                  </>
                ) : (
                  /* Preview state */
                  <>
                    <h2 className="text-lg font-medium text-white mb-4">Import Preview</h2>

                    {/* Editable name field */}
                    <div className="mb-4">
                      <label className="block text-xs text-gray-400 mb-1">Document Name</label>
                      <input
                        type="text"
                        value={editableName}
                        onChange={(e) => setEditableName(e.target.value)}
                        placeholder="Enter document name"
                        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
                      />
                    </div>

                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Format:</span>
                        <span className="text-white">{importResult.format}</span>
                      </div>
                      {importResult.fileName && (
                        <div className="flex justify-between">
                          <span className="text-gray-400">File:</span>
                          <span className="text-white">{importResult.fileName}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-gray-400">Size:</span>
                        <span className="text-white">
                          {formatFileSize(importResult.data.length)}
                          <span className="text-gray-500 ml-1">({importResult.data.length.toLocaleString()} bytes)</span>
                        </span>
                      </div>
                      {importResult.startAddress !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-gray-400">Address Range:</span>
                          <span className="text-white font-mono">
                            0x{importResult.startAddress.toString(16).padStart(4, "0")} -
                            0x{(importResult.endAddress ?? importResult.startAddress).toString(16).padStart(4, "0")}
                          </span>
                        </div>
                      )}
                      {importResult.entryPoint !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-gray-400">Entry Point:</span>
                          <span className="text-white font-mono">
                            0x{importResult.entryPoint.toString(16).padStart(4, "0")}
                          </span>
                        </div>
                      )}
                    </div>

                    {importResult.warnings.length > 0 && (
                      <div className="mt-4 p-3 bg-retro-amber/10 border border-retro-amber/30 rounded">
                        <h3 className="text-sm font-medium text-retro-amber mb-2">Warnings</h3>
                        <ul className="text-xs text-gray-400 space-y-1">
                          {importResult.warnings.map((warning, i) => (
                            <li key={i}>{warning}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="mt-6 flex gap-3">
                      <Button variant="ghost" onClick={handleReset}>
                        Cancel
                      </Button>
                      <Button variant="cyan" onClick={handleImport} disabled={isImporting || !editableName.trim()}>
                        {isImporting ? "Importing..." : "Import to Library"}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Format selection and file upload */}
          {!importResult && (
            <>
              {/* Format options grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto mb-8">
                {FORMAT_OPTIONS.map((option) => {
                  const colors = colorClasses[option.color];
                  const isSelected = selectedFormat === option.id;
                  return (
                    <button
                      key={option.id}
                      onClick={() => setSelectedFormat(option.id)}
                      className={`
                        card-retro p-4 text-left transition-all group
                        border ${isSelected ? colors.selected : `${colors.border} ${colors.borderHover} ${colors.bg}`}
                      `}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`
                          w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0
                          ${colors.iconBg}
                        `}
                        >
                          <span className={colors.icon}>{option.icon}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h2 className="text-sm font-medium text-gray-200 group-hover:text-white transition-colors">
                            {option.title}
                          </h2>
                          <p className="text-xs text-gray-500 group-hover:text-gray-400 transition-colors mt-0.5">
                            {option.description}
                          </p>
                        </div>
                        {isSelected && (
                          <svg className="w-5 h-5 text-retro-cyan flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* File upload section */}
              <div className="max-w-xl mx-auto">
                <div
                  className={`
                    border-2 border-dashed border-retro-grid/50 rounded-lg p-8 text-center
                    hover:border-retro-cyan/50 transition-colors
                    ${isImporting ? "opacity-50 pointer-events-none" : ""}
                  `}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileSelect}
                    accept={getAcceptAttribute()}
                    className="hidden"
                    id="file-input"
                    disabled={isImporting}
                  />
                  <label
                    htmlFor="file-input"
                    className="cursor-pointer flex flex-col items-center"
                  >
                    <svg
                      className="w-12 h-12 text-gray-500 mb-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      />
                    </svg>
                    <span className="text-gray-300 mb-1">
                      {isImporting ? "Processing..." : "Click to upload a file"}
                    </span>
                    <span className="text-xs text-gray-500">
                      {selectedFormat === "auto"
                        ? "Format will be detected automatically"
                        : `Expected format: ${IMPORT_FORMATS.find((f) => f.id === selectedFormat)?.name}`}
                    </span>
                  </label>
                </div>

                {/* Error display */}
                {error && (
                  <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                    <p className="text-sm text-red-400">{error}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
}
