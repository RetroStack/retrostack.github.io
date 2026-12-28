/**
 * A machine's display as text: what each kind of screen shows, as an agent
 * can read it. Character screens become lines, seven-segment displays their
 * digits, front panels their lamps.
 *
 * Each screen's own mapping from a byte to what it draws lives here, so the
 * screens and the text agree.
 *
 * @module tools/ide/lib/screen-text
 */

import { FRONT_PANEL_STATUS_LAMPS } from "@/tools/ide/lib/core/emulator/components/generic/front-panel";
import type { DisplayConfig } from "@/tools/ide/lib/types/machine-config";

/** A terminal's lines: printable ASCII as itself, anything else as a space. */
export function terminalLines(buffer: Uint8Array | null, cols: number, rows: number): string[] {
  const lines: string[] = [];
  for (let row = 0; row < rows; row++) {
    let line = "";
    for (let col = 0; col < cols; col++) {
      const index = row * cols + col;
      const byte = buffer && index < buffer.length ? buffer[index]! : 0x20;
      line += byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : " ";
    }
    lines.push(line);
  }
  return lines;
}

/** What the C64 screen draws for a byte: A-Z and printable ASCII as themselves, anything else as a block. */
export function c64Glyph(byte: number): string {
  if (byte >= 0x20 && byte <= 0x7e) return String.fromCharCode(byte);
  return "█";
}

/**
 * The TRS-80 character generator's index for a video byte. Without the
 * lowercase modification, ROM address bit 6 is NOR of bits 5 and 7, as on
 * the Model I.
 */
export function trs80CharRomIndex(code: number, lowercaseMod: boolean): number {
  if (lowercaseMod) return code & 0x7f;
  const bit5 = (code >> 5) & 1;
  const bit7 = (code >> 7) & 1;
  const romBit6 = (bit5 | bit7) === 0 ? 1 : 0;
  return (code & 0x3f) | (romBit6 << 6);
}

/**
 * A 2x3 block graphic as one character from Unicode's sextants. Bits 0 to 5
 * are the top-left, top-right, middle-left, middle-right, bottom-left and
 * bottom-right blocks, as on the TRS-80.
 */
export function sextant(bits: number): string {
  const v = bits & 0x3f;
  if (v === 0) return " ";
  if (v === 0x3f) return "█";
  if (v === 0x15) return "▌";
  if (v === 0x2a) return "▐";
  return String.fromCodePoint(0x1fb00 + v - 1 - (v > 0x15 ? 1 : 0) - (v > 0x2a ? 1 : 0));
}

/** A TRS-80 video byte as text: block graphics as sextants, characters by their ROM glyph. */
export function trs80Char(byte: number, lowercaseMod: boolean): string {
  if (byte & 0x80) return sextant(byte);
  const index = trs80CharRomIndex(byte, lowercaseMod);
  return index >= 0x20 && index < 0x7f ? String.fromCharCode(index) : "?";
}

/** Seven-segment patterns, segment a in bit 0 to g in bit 6, and what they read as. */
const SEGMENT_CHARS = new Map<number, string>([
  [0x00, " "],
  [0x3f, "0"],
  [0x06, "1"],
  [0x5b, "2"],
  [0x4f, "3"],
  [0x66, "4"],
  [0x6d, "5"],
  [0x7d, "6"],
  [0x07, "7"],
  [0x27, "7"],
  [0x7f, "8"],
  [0x6f, "9"],
  [0x67, "9"],
  [0x77, "A"],
  [0x7c, "b"],
  [0x39, "C"],
  [0x58, "c"],
  [0x5e, "d"],
  [0x79, "E"],
  [0x71, "F"],
  [0x76, "H"],
  [0x38, "L"],
  [0x54, "n"],
  [0x5c, "o"],
  [0x73, "P"],
  [0x50, "r"],
  [0x3e, "U"],
  [0x40, "-"],
  [0x08, "_"],
]);

/** A digit's segments as the character they show, "?" for a pattern that is none. Bit 7, a decimal point, is left out. */
export const sevenSegmentChar = (mask: number) => SEGMENT_CHARS.get(mask & 0x7f) ?? "?";

const word = (value: unknown, bits: number) => (Number(value ?? 0) >>> 0).toString(2).padStart(bits, "0").slice(-bits);

/**
 * A front panel as rows of bits, the highest on the left as on the panel:
 * the address and data lamps, the status lamps (and which of them are lit,
 * by name), and where the sixteen switches stand.
 */
export function frontPanelText(panel: { address: unknown; data: unknown; status: unknown; switches: unknown }) {
  const status = Number(panel.status ?? 0);
  return {
    kind: "lamps" as const,
    address: word(panel.address, 16),
    data: word(panel.data, 8),
    status: word(status, 8),
    lit: FRONT_PANEL_STATUS_LAMPS.filter((_, bit) => status & (1 << bit)),
    switches: word(panel.switches, 16),
  };
}

export type ScreenText =
  | { kind: "text"; cols: number; rows: number; lines: string[]; cursor?: { x: number; y: number } }
  | { kind: "digits"; text: string; segments: string[] }
  | { kind: "lamps"; address: string; data: string; status: string; lit: string[]; switches: string }
  | { kind: "none"; reason: string };

/** What a machine's display shows, as text. */
export function screenText(input: {
  display: DisplayConfig | undefined;
  buffer: Uint8Array | null;
  cpuState: Record<string, unknown>;
  lowercaseMod?: boolean;
}): ScreenText {
  const { display, buffer, cpuState } = input;
  switch (display?.type) {
    case "video-ram": {
      // The TRS-80 variants are the machines with video RAM.
      const wide = Boolean(cpuState.wideMode);
      const cols = wide ? 32 : 64;
      const lines = Array.from({ length: 16 }, (_, row) =>
        Array.from({ length: cols }, (_, col) => {
          // In wide mode the hardware reads only even columns.
          const index = row * 64 + (wide ? col * 2 : col);
          return trs80Char(buffer && index < buffer.length ? buffer[index]! : 0x20, input.lowercaseMod ?? false);
        }).join(""),
      );
      return { kind: "text", cols, rows: 16, lines };
    }
    case "vic-ii": {
      const lines = Array.from({ length: 25 }, (_, row) =>
        Array.from({ length: 40 }, (_, col) => {
          const index = row * 40 + col;
          const byte = buffer && index < buffer.length ? buffer[index]! : 0x20;
          return byte === 0x20 ? " " : c64Glyph(byte);
        }).join(""),
      );
      return { kind: "text", cols: 40, rows: 25, lines };
    }
    case "terminal": {
      const cols = display.cols ?? 80;
      const rows = display.rows ?? 24;
      return { kind: "text", cols, rows, lines: terminalLines(buffer, cols, rows), cursor: { x: Number(cpuState.cursorX ?? 0), y: Number(cpuState.cursorY ?? 0) } };
    }
    case "seven-segment": {
      const digits = (cpuState.displayDigits as number[] | undefined) ?? [];
      return { kind: "digits", text: digits.map(sevenSegmentChar).join(""), segments: digits.map((mask) => word(mask, 8)) };
    }
    case "front-panel":
      return frontPanelText({ address: cpuState.addressBus, data: cpuState.dataBus, status: cpuState.statusLeds, switches: cpuState.panelSwitches });
    default:
      return { kind: "none", reason: `This machine's display (${display?.type ?? "none"}) has no text form.` };
  }
}

/**
 * A screen as it is read to a screen reader: its lines, without the blank
 * that pads each to the screen's width, and without the empty lines under
 * the last one. Null for a display that is not a screen of text: a trainer's
 * digits and a front panel's lamps are on the page as they are.
 */
export function screenReaderText(screen: ScreenText): string | null {
  if (screen.kind !== "text") return null;
  return screen.lines
    .map((line) => line.trimEnd())
    .join("\n")
    .trimEnd();
}
