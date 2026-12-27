"use client";

import { useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { DATA_IMAGE_FORMATS } from "@/tools/ide/lib/tape-converter/constants";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { formatFileSize } from "@/core/lib/utils/formatting";
import EncodingTable from "./EncodingTable";

export default function CrossEncodingPanel() {
  const sourceEncodingId = useTapeConverterStore((s) => s.sourceEncodingId);
  const setSourceEncoding = useTapeConverterStore((s) => s.setSourceEncoding);
  const decodedBytes = useTapeConverterStore((s) => s.decodedBytes);
  const decodeError = useTapeConverterStore((s) => s.decodeError);
  const decodeProblems = useTapeConverterStore((s) => s.decodeProblems);
  const formatId = useTapeConverterStore((s) => s.formatId);

  const needsManualSelection = formatId === "csw" || formatId === "wav";
  // A data pack is its data: its bytes are shown with no encoding, and there is none to detect.
  const isDataImage = formatId !== null && DATA_IMAGE_FORMATS.has(formatId);

  /*
    The empty value stays a real option rather than a placeholder.

    It means two different things depending on the format — "Auto-detect" when
    the container implies an encoding, "Select encoding..." when it does not —
    and it is selectable in both cases, which a placeholder is not.

    `preserveOrder`: the adapters are declared grouped by system.
  */
  const encodingOptions = useMemo(
    () => [
      { value: "", label: isDataImage ? "None: the file is its data" : needsManualSelection ? "Select encoding..." : "Auto-detect" },
      ...encodingAdapters.map((adapter) => ({
        value: adapter.id,
        label: `${adapter.name} (${adapter.system})`,
      })),
    ],
    [needsManualSelection, isDataImage],
  );

  return (
    <div className="rounded-lg border border-retro-grid/50 bg-retro-navy/50 p-4">
      <h2 className="text-sm font-semibold text-text-secondary mb-1">Cross-System Re-Encoding</h2>
      <p className="text-xs text-text-muted mb-3">
        Decode the tape data and re-encode for a different system
      </p>

      {/* Source encoding selector */}
      <div className="flex items-center gap-3 mb-3">
        <label className="text-xs text-text-muted">Source encoding:</label>
        <SingleSelectDropdown
          value={sourceEncodingId ?? ""}
          onChange={(id) => setSourceEncoding(id === "" ? null : id)}
          options={encodingOptions}
          preserveOrder
          ariaLabel="Source encoding"
          className="min-w-[16rem]"
        />

        {sourceEncodingId && (
          <span className="text-xs text-text-muted">
            {encodingAdapters.find((a) => a.id === sourceEncodingId)?.method}
          </span>
        )}
      </div>

      {/* Decode result */}
      {decodeError && (
        <div
          className="rounded px-3 py-2 text-xs mb-3 border bg-status-error/15 border-status-error/40 text-status-error"
        >
          {decodeError}
        </div>
      )}

      {decodedBytes && (
        <div className="mb-4">
          <span className="text-xs text-text-muted">
            Decoded: <span className="text-status-ok">{formatFileSize(decodedBytes.length)}</span>
            {" "}({decodedBytes.length.toLocaleString()} bytes)
          </span>
        </div>
      )}

      {/* What the tape's checksums, parity bits and second copies say of the bytes above: they are given all the same. */}
      {decodeProblems.length > 0 && (
        <ul aria-label="What the tape's own checks say" className="mb-4 space-y-1 rounded border border-status-warn/40 bg-status-warn/10 px-3 py-2 text-xs text-status-warn">
          {decodeProblems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}

      {/* Target encoding table */}
      {decodedBytes && decodedBytes.length > 0 ? (
        <EncodingTable />
      ) : !decodeError && sourceEncodingId ? (
        <p className="text-xs text-text-muted">No data decoded — the source encoding may not match the tape content.</p>
      ) : !sourceEncodingId && needsManualSelection ? (
        <p className="text-xs text-text-muted">Select a source encoding to decode the tape data.</p>
      ) : null}
    </div>
  );
}
