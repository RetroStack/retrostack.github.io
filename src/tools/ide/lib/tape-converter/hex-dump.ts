/**
 * The decoded bytes as the converter's Hex Dump tab lists them: sixteen to a
 * row, with the row's offset and its printable characters.
 */

export const BYTES_PER_ROW = 16;

export interface HexDumpRow {
  offset: number;
  /** Two hex digits per byte; blank past the end of the data. */
  hex: string[];
  ascii: string;
}

function hexByte(b: number): string {
  return b.toString(16).padStart(2, "0").toUpperCase();
}

export function hexOffset(offset: number): string {
  return offset.toString(16).padStart(8, "0").toUpperCase();
}

function printableAscii(b: number): string {
  return b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : ".";
}

/** Rows `startRow` up to `endRow`. */
export function hexDumpRows(data: Uint8Array, startRow: number, endRow: number): HexDumpRow[] {
  const result: HexDumpRow[] = [];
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
}

/** The whole dump as text, a row a line, laid out as the tab shows it. */
export function hexDumpText(data: Uint8Array): string {
  return hexDumpRows(data, 0, Math.ceil(data.length / BYTES_PER_ROW))
    .map((row) => `${hexOffset(row.offset)}  ${row.hex.slice(0, 8).join(" ")}  ${row.hex.slice(8).join(" ")}    ${row.ascii}`.trimEnd())
    .join("\n");
}
