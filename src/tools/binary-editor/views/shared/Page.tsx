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
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Container } from "@/core/components/Container";
import { NeonText } from "@/core/components/NeonText";
import { Button } from "@/core/components/Button";
import {
  decodeBinaryData,
  getHashFromUrl,
  formatFileSize,
  type SharedBinaryData,
} from "@/tools/binary-editor/lib/storage/sharing";
import { indexedDBDocumentStorage } from "@/tools/binary-editor/lib/storage/storage";
import { downloadExport } from "@/tools/binary-editor/lib/export/formats";
import type { BinaryDocument, BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";
import { useToast } from "@/core/components/toast/useToast";
import { ChevronLeftIcon, SpinnerIcon } from "@/core/components/icons/UIIcons";
import { DownloadIcon, SaveIcon } from "@/core/components/icons/ActionIcons";
import { FileIcon } from "@/core/components/icons/FileIcons";
import { ErrorIcon } from "@/core/components/icons/StatusIcons";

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
            <span className="text-retro-cyan w-20 flex-shrink-0">{line.offset.toString(16).padStart(8, "0")}</span>
            <span className="text-gray-300 flex-1">{line.hex}</span>
            <span className="text-retro-amber ml-4">{line.ascii}</span>
          </div>
        ))}
        {truncated && (
          <div className="text-gray-400 mt-2 text-center">... {data.length - displayLength} more bytes ...</div>
        )}
      </div>
    </div>
  );
}

/**
 * Shared binary viewer page
 */
export function Page() {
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
    // `>>> 0` makes it unsigned; `& 0xffffffff` immediately puts it back through
    // ToInt32 and undoes that, so a high bit produced a negative number, a
    // leading "-", nine characters, and a `padStart(8)` that could never fire.
    // Measured: "-5487170E".
    return (crc >>> 0).toString(16).padStart(8, "0").toUpperCase();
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
      // Open the saved document directly - the library route ignores ?id=.
      router.push(`/tools/binary-rom-editor/edit?id=${docId}`);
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
              className="text-xs text-gray-400 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
            >
              <ChevronLeftIcon className="w-3 h-3" />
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
                <ErrorIcon className="w-16 h-16 text-red-400 mx-auto mb-4" />
                <h2 className="text-lg font-medium text-white mb-2">Unable to Load Shared Data</h2>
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
              <SpinnerIcon className="w-12 h-12 text-retro-cyan animate-spin" />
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
                      <FileIcon className="w-7 h-7 text-retro-cyan" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-white">{sharedData.name}</h2>
                      {sharedData.description && <p className="text-sm text-gray-400 mt-1">{sharedData.description}</p>}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={handleDownload} title="Download as file">
                      <DownloadIcon className="w-4 h-4 mr-1.5" />
                      Download
                    </Button>
                    <Button variant="cyan" onClick={handleSaveToLibrary} disabled={isSaving}>
                      {isSaving ? (
                        <>
                          <SpinnerIcon className="w-4 h-4 mr-1.5 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <SaveIcon className="w-4 h-4 mr-1.5" />
                          Save to Library
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Metadata */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-retro-grid/30">
                  <div>
                    <p className="text-xs text-gray-400 uppercase">Size</p>
                    <p className="text-sm text-white mt-1">{formatFileSize(sharedData.data.length)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 uppercase">Bytes</p>
                    <p className="text-sm text-white mt-1 font-mono">{sharedData.data.length.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 uppercase">Checksum</p>
                    <p className="text-sm text-white mt-1 font-mono">{checksum}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 uppercase">Format</p>
                    <p className="text-sm text-white mt-1">Binary</p>
                  </div>
                </div>
              </div>

              {/* Hex dump preview */}
              <div>
                <h3 className="text-sm font-medium text-gray-300 mb-3">Hex Preview</h3>
                <HexDump data={sharedData.data} />
              </div>

              {/* Action hint */}
              <p className="text-center text-sm text-gray-400">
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
