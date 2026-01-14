/**
 * Checksum Modal
 *
 * Modal dialog for calculating and displaying checksums of binary data.
 * Supports whole file and selection-based calculations.
 *
 * @module app/tools/binary-rom-editor/modals/ChecksumModal
 */
"use client";

import { useState, useCallback, useEffect } from "react";
import {
  Modal,
  ModalHeader,
  ModalContent,
} from "@/components/ui/Modal";
import type { ChecksumAlgorithm, AllChecksums } from "@/lib/binary-editor/analysis/checksum";
import {
  calculateAllChecksums,
  calculateRegionChecksum,
  getAlgorithmInfo,
  CHECKSUM_ALGORITHMS,
} from "@/lib/binary-editor/analysis/checksum";
import type { ByteSelection } from "@/lib/binary-editor/types";

/**
 * Props for ChecksumModal
 */
export interface ChecksumModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** Binary data to calculate checksums for */
  data: Uint8Array;
  /** Current selection (if any) */
  selection?: ByteSelection | null;
  /** File name for display */
  fileName?: string;
}

/**
 * Checksum display row
 */
interface ChecksumRowProps {
  algorithm: ChecksumAlgorithm;
  value: string | null;
  isCalculating: boolean;
}

function ChecksumRow({ algorithm, value, isCalculating }: ChecksumRowProps) {
  const info = getAlgorithmInfo(algorithm);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    if (value) {
      navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [value]);

  return (
    <div className="flex items-center gap-3 py-2 border-b border-retro-grid/20 last:border-0">
      <div className="w-20 text-sm text-gray-400 flex-shrink-0">{info.name}</div>
      <div className="flex-1 min-w-0">
        {isCalculating ? (
          <span className="text-gray-500 text-sm animate-pulse">Calculating...</span>
        ) : value ? (
          <code className="text-xs font-mono text-retro-cyan break-all select-all">
            {value}
          </code>
        ) : (
          <span className="text-gray-500 text-sm">-</span>
        )}
      </div>
      {value && (
        <button
          onClick={handleCopy}
          className="p-1 text-gray-400 hover:text-white transition-colors flex-shrink-0"
          title="Copy to clipboard"
        >
          {copied ? (
            <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}

/**
 * ChecksumModal Component
 */
export function ChecksumModal({
  isOpen,
  onClose,
  data,
  selection,
  fileName = "File",
}: ChecksumModalProps) {
  // State for whole file checksums
  const [fileChecksums, setFileChecksums] = useState<AllChecksums | null>(null);
  const [fileCalculating, setFileCalculating] = useState(false);
  const [fileTime, setFileTime] = useState(0);

  // State for selection checksums
  const [selectionChecksums, setSelectionChecksums] = useState<Record<string, string>>({});
  const [selectionCalculating, setSelectionCalculating] = useState(false);

  // Mode: file or selection
  const [mode, setMode] = useState<"file" | "selection">("file");

  const hasSelection = selection && selection.start <= selection.end;
  const selectionLength = hasSelection ? selection.end - selection.start + 1 : 0;

  // Calculate whole file checksums
  const calculateFileChecksums = useCallback(async () => {
    if (data.length === 0) return;

    setFileCalculating(true);
    const startTime = performance.now();

    try {
      const checksums = await calculateAllChecksums(data);
      setFileChecksums(checksums);
      setFileTime(performance.now() - startTime);
    } catch {
      // Handle error silently
    } finally {
      setFileCalculating(false);
    }
  }, [data]);

  // Calculate selection checksums
  const calculateSelectionChecksums = useCallback(async () => {
    if (!hasSelection || !selection) return;

    setSelectionCalculating(true);
    const results: Record<string, string> = {};

    try {
      // Calculate common checksums for selection
      const algorithms: ChecksumAlgorithm[] = ["crc32", "md5", "sha1", "sha256"];
      for (const algo of algorithms) {
        const value = await calculateRegionChecksum(data, selection.start, selection.end, algo);
        results[algo] = value;
      }
      setSelectionChecksums(results);
    } catch {
      // Handle error silently
    } finally {
      setSelectionCalculating(false);
    }
  }, [data, selection, hasSelection]);

  // Calculate on modal open
  useEffect(() => {
    if (isOpen) {
      setFileChecksums(null);
      setSelectionChecksums({});
      setMode(hasSelection ? "selection" : "file");

      if (hasSelection) {
        calculateSelectionChecksums();
      }
      calculateFileChecksums();
    }
  }, [isOpen, hasSelection, calculateFileChecksums, calculateSelectionChecksums]);

  // Switch mode and calculate if needed
  const handleModeChange = useCallback(
    (newMode: "file" | "selection") => {
      setMode(newMode);
      if (newMode === "selection" && hasSelection && Object.keys(selectionChecksums).length === 0) {
        calculateSelectionChecksums();
      }
    },
    [hasSelection, selectionChecksums, calculateSelectionChecksums]
  );

  const currentChecksums = mode === "file" ? fileChecksums : null;
  const currentCalculating = mode === "file" ? fileCalculating : selectionCalculating;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" ariaLabel="Checksums">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Checksums</h2>
      </ModalHeader>

      <ModalContent>
        {/* Mode selector (only if selection exists) */}
        {hasSelection && (
          <div className="mb-4">
            <div className="flex gap-2">
              <button
                onClick={() => handleModeChange("file")}
                className={`
                  flex-1 px-3 py-2 text-sm rounded border transition-colors
                  ${
                    mode === "file"
                      ? "bg-retro-cyan/20 border-retro-cyan text-retro-cyan"
                      : "bg-retro-dark border-retro-grid/50 text-gray-400 hover:border-retro-grid hover:text-white"
                  }
                `}
              >
                Entire File
              </button>
              <button
                onClick={() => handleModeChange("selection")}
                className={`
                  flex-1 px-3 py-2 text-sm rounded border transition-colors
                  ${
                    mode === "selection"
                      ? "bg-retro-cyan/20 border-retro-cyan text-retro-cyan"
                      : "bg-retro-dark border-retro-grid/50 text-gray-400 hover:border-retro-grid hover:text-white"
                  }
                `}
              >
                Selection ({selectionLength.toLocaleString()} bytes)
              </button>
            </div>
          </div>
        )}

        {/* Info section */}
        <div className="mb-4 p-3 bg-retro-dark/50 border border-retro-grid/30 rounded">
          <div className="text-sm text-gray-400">
            {mode === "file" ? (
              <>
                <span className="text-white">{fileName}</span>
                <span className="text-gray-500 ml-2">
                  ({data.length.toLocaleString()} bytes)
                </span>
                {fileTime > 0 && (
                  <span className="text-gray-500 ml-2">
                    Calculated in {fileTime.toFixed(1)}ms
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="text-white">Selection</span>
                <span className="text-gray-500 ml-2">
                  Offset 0x{selection!.start.toString(16).toUpperCase()} - 0x
                  {selection!.end.toString(16).toUpperCase()}
                </span>
                <span className="text-gray-500 ml-2">
                  ({selectionLength.toLocaleString()} bytes)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Checksums list */}
        <div className="border border-retro-grid/30 rounded overflow-hidden">
          <div className="bg-retro-dark/30 px-3 py-2 border-b border-retro-grid/30">
            <span className="text-sm text-gray-400">Common Algorithms</span>
          </div>
          <div className="p-3">
            {mode === "file" ? (
              <>
                <ChecksumRow
                  algorithm="crc32"
                  value={currentChecksums?.crc32 ?? null}
                  isCalculating={currentCalculating}
                />
                <ChecksumRow
                  algorithm="md5"
                  value={currentChecksums?.md5 ?? null}
                  isCalculating={currentCalculating}
                />
                <ChecksumRow
                  algorithm="sha1"
                  value={currentChecksums?.sha1 ?? null}
                  isCalculating={currentCalculating}
                />
                <ChecksumRow
                  algorithm="sha256"
                  value={currentChecksums?.sha256 ?? null}
                  isCalculating={currentCalculating}
                />
              </>
            ) : (
              <>
                <ChecksumRow
                  algorithm="crc32"
                  value={selectionChecksums.crc32 ?? null}
                  isCalculating={selectionCalculating}
                />
                <ChecksumRow
                  algorithm="md5"
                  value={selectionChecksums.md5 ?? null}
                  isCalculating={selectionCalculating}
                />
                <ChecksumRow
                  algorithm="sha1"
                  value={selectionChecksums.sha1 ?? null}
                  isCalculating={selectionCalculating}
                />
                <ChecksumRow
                  algorithm="sha256"
                  value={selectionChecksums.sha256 ?? null}
                  isCalculating={selectionCalculating}
                />
              </>
            )}
          </div>
        </div>

        {/* Algorithm info */}
        <div className="mt-4 text-xs text-gray-500">
          <p>Available algorithms: {CHECKSUM_ALGORITHMS.map((a) => getAlgorithmInfo(a).name).join(", ")}</p>
        </div>
      </ModalContent>
    </Modal>
  );
}

export default ChecksumModal;
