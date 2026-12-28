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
import { Modal, ModalHeader, ModalContent } from "@/core/components/Modal";
import type { ChecksumAlgorithm, AllChecksums } from "@/tools/binary-editor/lib/analysis/checksum";
import {
  calculateAllChecksums,
  calculateRegionChecksums,
  getAlgorithmInfo,
  CHECKSUM_ALGORITHMS,
} from "@/tools/binary-editor/lib/analysis/checksum";
import { errorMessage } from "@/core/lib/errors";
import type { ByteSelection } from "@/tools/binary-editor/lib/types";
import { CopyIcon } from "@/core/components/icons/ActionIcons";
import { CheckmarkStrokeIcon, WarningIcon } from "@/core/components/icons/StatusIcons";
import { useCopyFeedback } from "@/core/hooks/useCopyFeedback";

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
  // The tick is for a copy that was made; it used to show on the click.
  const { state, message, copy } = useCopyFeedback();

  const handleCopy = useCallback(() => {
    if (value) void copy(value);
  }, [value, copy]);

  return (
    <div className="flex items-center gap-3 py-2 border-b border-retro-grid/20 last:border-0">
      <div className="w-20 text-sm text-gray-400 flex-shrink-0">{info.name}</div>
      <div className="flex-1 min-w-0">
        {isCalculating ? (
          <span className="text-gray-400 text-sm animate-pulse">Calculating...</span>
        ) : value ? (
          <code className="text-xs font-mono text-retro-cyan break-all select-all">{value}</code>
        ) : (
          <span className="text-gray-400 text-sm">-</span>
        )}
      </div>
      {value && (
        <button
          onClick={handleCopy}
          className="p-1 text-gray-400 hover:text-white transition-colors flex-shrink-0"
          title={state === "failed" ? (message ?? "Copy failed") : "Copy to clipboard"}
        >
          {state === "copied" ? (
            <CheckmarkStrokeIcon className="w-4 h-4 text-green-400" />
          ) : state === "failed" ? (
            <WarningIcon className="w-4 h-4 text-status-error" />
          ) : (
            <CopyIcon className="w-4 h-4" />
          )}
        </button>
      )}
    </div>
  );
}

/**
 * ChecksumModal Component
 */
export function ChecksumModal({ isOpen, onClose, data, selection, fileName = "File" }: ChecksumModalProps) {
  // State for whole file checksums
  const [fileChecksums, setFileChecksums] = useState<AllChecksums | null>(null);
  const [fileCalculating, setFileCalculating] = useState(false);
  const [fileTime, setFileTime] = useState(0);

  // State for selection checksums
  const [selectionChecksums, setSelectionChecksums] = useState<Partial<AllChecksums>>({});
  const [selectionCalculating, setSelectionCalculating] = useState(false);

  // Why a calculation failed: a browser without Web Crypto left four dashes and no word.
  const [problem, setProblem] = useState<string | null>(null);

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
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setFileCalculating(false);
    }
  }, [data]);

  // Calculate selection checksums
  const calculateSelectionChecksums = useCallback(async () => {
    if (!hasSelection || !selection) return;

    setSelectionCalculating(true);

    try {
      setSelectionChecksums(await calculateRegionChecksums(data, selection.start, selection.end));
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setSelectionCalculating(false);
    }
  }, [data, selection, hasSelection]);

  // Calculate on modal open
  useEffect(() => {
    if (isOpen) {
      setFileChecksums(null);
      setSelectionChecksums({});
      setProblem(null);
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
    [hasSelection, selectionChecksums, calculateSelectionChecksums],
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
            <div role="group" aria-label="Checksum of" className="flex gap-2">
              <button
                aria-pressed={mode === "file"}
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
                aria-pressed={mode === "selection"}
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
                <span className="text-gray-400 ml-2">({data.length.toLocaleString()} bytes)</span>
                {fileTime > 0 && <span className="text-gray-400 ml-2">Calculated in {fileTime.toFixed(1)}ms</span>}
              </>
            ) : (
              <>
                <span className="text-white">Selection</span>
                <span className="text-gray-400 ml-2">
                  Offset 0x{selection!.start.toString(16).toUpperCase()} - 0x
                  {selection!.end.toString(16).toUpperCase()}
                </span>
                <span className="text-gray-400 ml-2">({selectionLength.toLocaleString()} bytes)</span>
              </>
            )}
          </div>
        </div>

        {problem && (
          <p role="alert" className="mb-4 text-sm text-status-error">
            The checksums could not be calculated: {problem}
          </p>
        )}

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
                <ChecksumRow algorithm="md5" value={currentChecksums?.md5 ?? null} isCalculating={currentCalculating} />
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
        <div className="mt-4 text-xs text-gray-400">
          <p>Available algorithms: {CHECKSUM_ALGORITHMS.map((a) => getAlgorithmInfo(a).name).join(", ")}</p>
        </div>
      </ModalContent>
    </Modal>
  );
}
