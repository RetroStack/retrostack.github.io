"use client";

import { useState, useMemo } from "react";

const BYTES_PER_ROW = 16;
const MAX_VISIBLE_ROWS = 32;

function hexByte(b: number): string {
  return b.toString(16).padStart(2, "0").toUpperCase();
}

function hexOffset(offset: number): string {
  return offset.toString(16).padStart(8, "0").toUpperCase();
}

function printableAscii(b: number): string {
  return b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : ".";
}

export default function HexDumpView({ data }: { data: Uint8Array }) {
  const totalRows = Math.ceil(data.length / BYTES_PER_ROW);
  const [page, setPage] = useState(0);
  const rowsPerPage = MAX_VISIBLE_ROWS;
  const totalPages = Math.ceil(totalRows / rowsPerPage);

  const rows = useMemo(() => {
    const startRow = page * rowsPerPage;
    const endRow = Math.min(startRow + rowsPerPage, totalRows);
    const result: { offset: number; hex: string[]; ascii: string }[] = [];

    for (let r = startRow; r < endRow; r++) {
      const offset = r * BYTES_PER_ROW;
      const hex: string[] = [];
      let ascii = "";

      for (let i = 0; i < BYTES_PER_ROW; i++) {
        const idx = offset + i;
        if (idx < data.length) {
          hex.push(hexByte(data[idx]));
          ascii += printableAscii(data[idx]);
        } else {
          hex.push("  ");
          ascii += " ";
        }
      }

      result.push({ offset, hex, ascii });
    }
    return result;
  }, [data, page, rowsPerPage, totalRows]);

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-text-muted">
          {data.length.toLocaleString()} bytes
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
