/**
 * The Model I's memory and I/O maps: what answers where, from the reference's
 * readings of the boards. Only decoded ranges are listed.
 */

import { referenceDoc, type ExternalLink } from "@/systems/trs80-model-i/lib/links";

export interface AddressRange {
  start: number;
  /** The last address in the range. */
  end: number;
  name: string;
  detail: string;
  sources: readonly ExternalLink[];
}

export const MEMORY_MAP: readonly AddressRange[] = [
  {
    start: 0x0000,
    end: 0x2fff,
    name: "ROM",
    detail: "12K of Level II BASIC. Rev G fits an 8K 2364 and a 4K 2332; the earlier boards two 4K 2332s.",
    sources: [referenceDoc("docs/revisions.md")],
  },
  {
    start: 0x37e0,
    end: 0x37ff,
    name: "Expansion Interface",
    detail:
      "Drive select and interrupt status at 37E0, the cassette deck at 37E4, the printer at 37E8 and the FD1771 at 37EC–37EF. A4 is not decoded, so 37F0–37FF repeats them.",
    sources: [referenceDoc("docs/schematics-model-1-ei-rev-d.md")],
  },
  {
    start: 0x3800,
    end: 0x3bff,
    name: "Keyboard",
    detail: "The key matrix, one row per address bit. A8 and A9 are not decoded, so the 256-byte window appears four times.",
    sources: [referenceDoc("docs/keyboard.md")],
  },
  {
    start: 0x3c00,
    end: 0x3fff,
    name: "Video RAM",
    detail: "64 × 16 characters, one byte each.",
    sources: [referenceDoc("docs/video.md")],
  },
  {
    start: 0x4000,
    end: 0x7fff,
    name: "RAM",
    detail: "The main board's 4K, 8K or 16K, from 4000 up.",
    sources: [referenceDoc("docs/revisions.md"), referenceDoc("docs/schematics-model-1-ei-rev-d.md")],
  },
  {
    start: 0x8000,
    end: 0xffff,
    name: "Expansion Interface RAM",
    detail: "Up to 32K, in two banks at 8000–BFFF and C000–FFFF.",
    sources: [referenceDoc("docs/schematics-model-1-ei-rev-d.md")],
  },
];

export const IO_PORTS: readonly AddressRange[] = [
  {
    start: 0xe8,
    end: 0xeb,
    name: "RS-232-C card",
    detail:
      "Modem status and control, the baud rate (write-only), UART status and format, and data. The Expansion Interface decodes E8–EF; the card answers the lower four.",
    sources: [referenceDoc("docs/rs232.md")],
  },
  {
    start: 0xff,
    end: 0xff,
    name: "Cassette and display width",
    detail:
      "Writing sets the cassette output (bits 0–1), the motor (bit 2) and 32-column mode (bit 3); reading returns the tape input (bit 7) and the width (bit 6). A8–A15 are not decoded.",
    sources: [referenceDoc("docs/schematics-model-1-rev-g.md"), referenceDoc("docs/cassette.md")],
  },
];

const hex = (value: number, digits: number) => value.toString(16).toUpperCase().padStart(digits, "0");

/** A range as the maps print it: `0000–2FFF`, or `FF` for a single address. */
export function formatRange({ start, end }: Pick<AddressRange, "start" | "end">, digits: 2 | 4): string {
  return start === end ? hex(start, digits) : `${hex(start, digits)}–${hex(end, digits)}`;
}
