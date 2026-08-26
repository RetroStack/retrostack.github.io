"use client";

import { useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { formatSize } from "@/tools/ide/lib/tape-converter/convert";
import EncodingTable from "./EncodingTable";

export default function CrossEncodingPanel() {
  const sourceEncodingId = useTapeConverterStore((s) => s.sourceEncodingId);
  const setSourceEncoding = useTapeConverterStore((s) => s.setSourceEncoding);
  const decodedBytes = useTapeConverterStore((s) => s.decodedBytes);
  const decodeError = useTapeConverterStore((s) => s.decodeError);
  const formatId = useTapeConverterStore((s) => s.formatId);

  const needsManualSelection = formatId === "csw" || formatId === "wav";

  /*
    The empty value stays a real option rather than a placeholder.

    It means two different things depending on the format — "Auto-detect" when
    the container implies an encoding, "Select encoding..." when it does not —
    and it is selectable in both cases, which a placeholder is not.

    `preserveOrder`: the adapters are declared grouped by system.
  */
  const encodingOptions = useMemo(
    () => [
      { value: "", label: needsManualSelection ? "Select encoding..." : "Auto-detect" },
      ...encodingAdapters.map((adapter) => ({
        value: adapter.id,
        label: `${adapter.name} (${adapter.system})`,
      })),
    ],
    [needsManualSelection],
  );

  return (
    <div className="rounded-lg border p-4" style={{ background: "#1a1a2e", borderColor: "#2a2a4a" }}>
      <h2 className="text-sm font-semibold text-gray-300 mb-1">Cross-System Re-Encoding</h2>
      <p className="text-xs text-gray-500 mb-3">
        Decode the tape data and re-encode for a different system
      </p>

      {/* Source encoding selector */}
      <div className="flex items-center gap-3 mb-3">
        <label className="text-xs text-gray-400">Source encoding:</label>
        <SingleSelectDropdown
          value={sourceEncodingId ?? ""}
          onChange={(id) => setSourceEncoding(id === "" ? null : id)}
          options={encodingOptions}
          preserveOrder
          ariaLabel="Source encoding"
          className="min-w-[16rem]"
        />

        {sourceEncodingId && (
          <span className="text-xs text-gray-500">
            {encodingAdapters.find((a) => a.id === sourceEncodingId)?.method}
          </span>
        )}
      </div>

      {/* Decode result */}
      {decodeError && (
        <div
          className="rounded px-3 py-2 text-xs mb-3 border"
          style={{ background: "#2a1020", borderColor: "#5a2040", color: "#ff6b6b" }}
        >
          {decodeError}
        </div>
      )}

      {decodedBytes && (
        <div className="mb-4">
          <span className="text-xs text-gray-400">
            Decoded: <span className="text-green-400">{formatSize(decodedBytes.length)}</span>
            {" "}({decodedBytes.length.toLocaleString()} bytes)
          </span>
        </div>
      )}

      {/* Target encoding table */}
      {decodedBytes && decodedBytes.length > 0 ? (
        <EncodingTable />
      ) : !decodeError && sourceEncodingId ? (
        <p className="text-xs text-gray-500">No data decoded — the source encoding may not match the tape content.</p>
      ) : !sourceEncodingId && needsManualSelection ? (
        <p className="text-xs text-gray-500">Select a source encoding to decode the tape data.</p>
      ) : null}
    </div>
  );
}
