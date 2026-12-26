"use client";

import { useState, useMemo } from "react";
import { BYTES_PER_ROW, hexDumpRows, hexOffset } from "@/tools/ide/lib/tape-converter/hex-dump";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";

const MAX_VISIBLE_ROWS = 32;

export default function HexDumpView({ data }: { data: Uint8Array }) {
  const totalRows = Math.ceil(data.length / BYTES_PER_ROW);
  const [page, setPage] = useState(0);
  const rowsPerPage = MAX_VISIBLE_ROWS;
  const totalPages = Math.ceil(totalRows / rowsPerPage);

  // What is shown here can be saved: a TRS-80 tape as the .cas an emulator loads, any other as the bytes.
  const encodingId = useTapeConverterStore((s) => s.sourceEncodingId);
  const rawKey = `raw-${encodingId}`;
  const rawError = useTapeConverterStore((s) => s.conversionErrors.get(rawKey));
  const isTrs80 = encodingId === "trs80-cas";
  const handleDownload = () => {
    const { runConversion, downloadResult } = useTapeConverterStore.getState();
    // Noted with the other conversions, then saved.
    runConversion(rawKey);
    downloadResult(rawKey);
  };

  const rows = useMemo(() => {
    const startRow = page * rowsPerPage;
    return hexDumpRows(data, startRow, Math.min(startRow + rowsPerPage, totalRows));
  }, [data, page, rowsPerPage, totalRows]);

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <span className="flex items-center gap-3 text-xs text-text-muted">
          {data.length.toLocaleString()} bytes
          {encodingId && (
            <button
              onClick={handleDownload}
              disabled={data.length === 0}
              title={isTrs80 ? "Save the decoded tape as a TRS-80 .cas file, with its leader and sync byte" : "Save the decoded bytes as a .bin file"}
              className="px-2 py-0.5 rounded border border-retro-grid/50 font-mono text-text-secondary disabled:opacity-30 hover:bg-retro-purple/30"
            >
              {isTrs80 ? "Download CAS" : "Download Bytes"}
            </button>
          )}
          {rawError && <span className="text-status-error">{rawError}</span>}
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="px-2 py-0.5 rounded border border-retro-grid/50 disabled:opacity-30 hover:bg-retro-purple/30"
            >
              Prev
            </button>
            <span className="text-text-muted">
              {page + 1} / {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
              disabled={page >= totalPages - 1}
              className="px-2 py-0.5 rounded border border-retro-grid/50 disabled:opacity-30 hover:bg-retro-purple/30"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Hex dump */}
      <div
        className="font-mono text-xs leading-5 overflow-x-auto rounded p-3"
        style={{ background: "var(--retro-dark)" }}
      >
        {/* Column headers */}
        <div className="text-text-muted mb-1">
          <span className="inline-block" style={{ width: "7ch" }}>Offset</span>
          <span className="inline-block ml-2">
            {Array.from({ length: BYTES_PER_ROW }, (_, i) =>
              i.toString(16).toUpperCase().padStart(2, " ")
            ).join(" ")}
          </span>
          <span className="ml-4">ASCII</span>
        </div>

        {rows.map((row) => (
          <div key={row.offset} className="hover:bg-retro-purple/20">
            <span className="text-yellow-600">{hexOffset(row.offset)}</span>
            <span className="text-text-secondary ml-2">
              {row.hex.slice(0, 8).join(" ")}
              <span className="text-text-muted"> </span>
              {row.hex.slice(8).join(" ")}
            </span>
            <span className="text-status-ok/70 ml-4">{row.ascii}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
