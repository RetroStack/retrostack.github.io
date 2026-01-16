/**
 * Binary Editor - Shared Binary View
 *
 * View page for shared binary data.
 * Decodes binary data from URL hash and displays a hex viewer.
 *
 * Features:
 * - Decode and display shared binary data
 * - Hex dump view
 * - Save to library
 * - Export to file
 *
 * @module app/tools/binary-rom-editor/shared/SharedBinaryView
 */
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { NeonText } from "@/components/effects/NeonText";
import { Button } from "@/components/ui/Button";
import {
  decodeBinaryData,
  getHashFromUrl,
  formatFileSize,
  type SharedBinaryData,
} from "@/lib/binary-editor/storage/sharing";
import { indexedDBDocumentStorage } from "@/lib/binary-editor/storage/storage";
import { downloadExport } from "@/lib/binary-editor/export/formats";
import type { BinaryDocument, BinaryDocumentMetadata } from "@/lib/binary-editor/types";
import { useToast } from "@/hooks/useToast";

/**
 * Format a byte as a two-digit hex string
 */
function toHex(byte: number): string {
  return byte.toString(16).padStart(2, "0").toUpperCase();
}

/**
 * Convert a byte to a printable ASCII character
 */
function toAscii(byte: number): string {
  if (byte >= 0x20 && byte <= 0x7e) {
    return String.fromCharCode(byte);
  }
  return ".";
}

/**
 * Hex dump component for displaying binary data
 */
function HexDump({
  data,
  bytesPerLine = 16,
  maxLines = 32,
}: {
  data: Uint8Array;
  bytesPerLine?: number;
  maxLines?: number;
}) {
  const lines: { offset: number; hex: string; ascii: string }[] = [];
  const displayLength = Math.min(data.length, maxLines * bytesPerLine);

  for (let i = 0; i < displayLength; i += bytesPerLine) {
    const lineData = data.slice(i, Math.min(i + bytesPerLine, displayLength));
    const hex = Array.from(lineData).map(toHex).join(" ");
    const ascii = Array.from(lineData).map(toAscii).join("");

    // Pad hex if line is short
    const paddedHex = hex.padEnd(bytesPerLine * 3 - 1, " ");

    lines.push({
      offset: i,
      hex: paddedHex,
      ascii,
    });
  }

  const truncated = data.length > displayLength;

  return (
    <div className="font-mono text-xs overflow-x-auto">
      <div className="bg-retro-dark/50 border border-retro-grid/30 rounded p-4">
        {lines.map((line) => (
          <div key={line.offset} className="flex whitespace-pre">
            <span className="text-retro-cyan w-20 flex-shrink-0">
              {line.offset.toString(16).padStart(8, "0")}
            </span>
            <span className="text-gray-300 flex-1">{line.hex}</span>
            <span className="text-retro-amber ml-4">{line.ascii}</span>
          </div>
        ))}
        {truncated && (
          <div className="text-gray-500 mt-2 text-center">
            ... {data.length - displayLength} more bytes ...
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Shared binary viewer page
 */
export function SharedBinaryView() {
  const router = useRouter();
  const { showToast } = useToast();

  const [sharedData, setSharedData] = useState<SharedBinaryData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Decode shared data from URL hash
  useEffect(() => {
    const hash = getHashFromUrl();
    if (!hash) {
      setError("No shared data found in URL. Please use a valid share link.");
      return;
    }

    try {
      const decoded = decodeBinaryData(hash);
      setSharedData(decoded);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to decode shared data");
    }
  }, []);

  // Calculate checksum for display
  const checksum = useMemo(() => {
    if (!sharedData) return null;

    // Simple CRC32-like checksum for display
    let crc = 0;
    for (let i = 0; i < sharedData.data.length; i++) {
      crc = ((crc << 5) - crc + sharedData.data[i]) | 0;
    }
    return ((crc >>> 0) & 0xffffffff).toString(16).padStart(8, "0").toUpperCase();
  }, [sharedData]);

  // Save to library
  const handleSaveToLibrary = useCallback(async () => {
    if (!sharedData) return;

    setIsSaving(true);
    try {
      const docId = crypto.randomUUID();
      const metadata: BinaryDocumentMetadata = {
        id: docId,
        name: sharedData.name,
        fileName: `${sharedData.name}.bin`,
        fileSize: sharedData.data.length,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        origin: "uploaded",
        description: sharedData.description || "Imported from share link",
      };

      const doc: BinaryDocument = {
        id: docId,
        name: metadata.name,
        data: sharedData.data,
        metadata,
        regions: [],
        bookmarks: [],
      };

      await indexedDBDocumentStorage.saveDocument(doc);
      showToast("Saved to library", "success");
      router.push(`/tools/binary-rom-editor?id=${docId}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Failed to save", "error");
    } finally {
      setIsSaving(false);
    }
  }, [sharedData, router, showToast]);

  // Download as file
  const handleDownload = useCallback(() => {
    if (!sharedData) return;

    downloadExport({
      data: sharedData.data,
      mimeType: "application/octet-stream",
      fileName: `${sharedData.name}.bin`,
      isText: false,
    });
    showToast("File downloaded", "success");
  }, [sharedData, showToast]);

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container size="default">
          {/* Page header */}
          <div className="mb-8">
            <Link
              href="/tools/binary-rom-editor"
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
              Binary ROM Editor
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">Shared Binary</NeonText>
            </h1>
          </div>

          {/* Error state */}
          {error && (
            <div className="max-w-2xl mx-auto">
              <div className="card-retro p-8 text-center">
                <svg
                  className="w-16 h-16 text-red-400 mx-auto mb-4"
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
                <h2 className="text-lg font-medium text-white mb-2">
                  Unable to Load Shared Data
                </h2>
                <p className="text-gray-400 mb-6">{error}</p>
                <Link href="/tools/binary-rom-editor">
                  <Button variant="cyan">Go to Binary Editor</Button>
                </Link>
              </div>
            </div>
          )}

          {/* Loading state */}
          {!sharedData && !error && (
            <div className="flex items-center justify-center py-16">
              <svg
                className="w-12 h-12 text-retro-cyan animate-spin"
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
            </div>
          )}

          {/* Success state with data */}
          {sharedData && (
            <div className="max-w-4xl mx-auto space-y-6">
              {/* Info card */}
              <div className="card-retro p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-lg bg-retro-cyan/20 flex items-center justify-center">
                      <svg
                        className="w-7 h-7 text-retro-cyan"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-white">
                        {sharedData.name}
                      </h2>
                      {sharedData.description && (
                        <p className="text-sm text-gray-400 mt-1">
                          {sharedData.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      onClick={handleDownload}
                      title="Download as file"
                    >
                      <svg
                        className="w-4 h-4 mr-1.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                        />
                      </svg>
                      Download
                    </Button>
                    <Button
                      variant="cyan"
                      onClick={handleSaveToLibrary}
                      disabled={isSaving}
                    >
                      {isSaving ? (
                        <>
                          <svg
                            className="w-4 h-4 mr-1.5 animate-spin"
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
                          Saving...
                        </>
                      ) : (
                        <>
                          <svg
                            className="w-4 h-4 mr-1.5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
                            />
                          </svg>
                          Save to Library
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Metadata */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-retro-grid/30">
                  <div>
                    <p className="text-xs text-gray-500 uppercase">Size</p>
                    <p className="text-sm text-white mt-1">
                      {formatFileSize(sharedData.data.length)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase">Bytes</p>
                    <p className="text-sm text-white mt-1 font-mono">
                      {sharedData.data.length.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase">Checksum</p>
                    <p className="text-sm text-white mt-1 font-mono">
                      {checksum}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase">Format</p>
                    <p className="text-sm text-white mt-1">Binary</p>
                  </div>
                </div>
              </div>

              {/* Hex dump preview */}
              <div>
                <h3 className="text-sm font-medium text-gray-300 mb-3">
                  Hex Preview
                </h3>
                <HexDump data={sharedData.data} />
              </div>

              {/* Action hint */}
              <p className="text-center text-sm text-gray-500">
                Save to your library to edit this binary data in the full editor.
              </p>
            </div>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
}
