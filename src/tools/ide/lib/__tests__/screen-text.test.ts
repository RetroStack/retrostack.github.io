/**
 * A machine's display as text, decoded as each screen draws it.
 */
import { c64Glyph, screenReaderText, screenText, sevenSegmentChar, sextant, terminalLines, trs80Char, trs80CharRomIndex } from "@/tools/ide/lib/screen-text";

const bytes = (text: string, size: number) => {
  const buffer = new Uint8Array(size).fill(0x20);
  buffer.set(Array.from(text, (char) => char.charCodeAt(0)));
  return buffer;
};

describe("character screens", () => {
  it("reads a terminal's printable ASCII, other bytes as spaces", () => {
    expect(terminalLines(new Uint8Array([0x48, 0x49, 0x07, 0x7f]), 2, 2)).toEqual(["HI", "  "]);
    expect(terminalLines(null, 3, 1)).toEqual(["   "]);
  });

  it("maps TRS-80 codes through the character generator as the Model I wires it", () => {
    // Codes 0x00-0x1F show @A-Z without the lowercase mod; 0x60-0x7F fold onto 0x20-0x3F.
    expect(trs80CharRomIndex(0x01, false)).toBe(0x41);
    expect(trs80CharRomIndex(0x61, false)).toBe(0x21);
    expect(trs80CharRomIndex(0x61, true)).toBe(0x61);
    expect(trs80Char(0x01, false)).toBe("A");
    expect(trs80Char(0x61, true)).toBe("a");
  });

  it("draws TRS-80 block graphics as sextants", () => {
    expect(sextant(0)).toBe(" ");
    expect(sextant(0x3f)).toBe("█");
    expect(sextant(0x15)).toBe("▌");
    expect(sextant(0x2a)).toBe("▐");
    expect(sextant(0x01)).toBe("\u{1fb00}");
    expect(sextant(0x3e)).toBe("\u{1fb3b}");
    expect(trs80Char(0x80 | 0x03, false)).toBe("\u{1fb02}");
  });

  it("reads the C64 screen as its canvas draws it", () => {
    expect(c64Glyph(0x41)).toBe("A");
    expect(c64Glyph(0x01)).toBe("█");
  });
});

describe("screenText", () => {
  it("reads a TRS-80 screen as 16 lines of 64, or 32 in wide mode", () => {
    const buffer = bytes("READY", 1024);
    const screen = screenText({ display: { type: "video-ram", componentId: "video-ram" }, buffer, cpuState: {} });
    expect(screen).toMatchObject({ kind: "text", cols: 64, rows: 16 });
    expect(screen.kind === "text" && screen.lines[0]!.trimEnd()).toBe("READY");
    const wide = screenText({ display: { type: "video-ram", componentId: "video-ram" }, buffer, cpuState: { wideMode: true } });
    expect(wide.kind === "text" && wide.lines[0]!.trimEnd()).toBe("RAY");
  });

  it("reads a terminal with its cursor", () => {
    const screen = screenText({ display: { type: "terminal", componentId: "pia", cols: 40, rows: 24 }, buffer: bytes("\\", 960), cpuState: { cursorX: 1, cursorY: 0 } });
    expect(screen).toMatchObject({ kind: "text", cols: 40, rows: 24, cursor: { x: 1, y: 0 } });
  });

  it("reads seven-segment digits", () => {
    expect(sevenSegmentChar(0x3f | 0x80)).toBe("0");
    expect(sevenSegmentChar(0x49)).toBe("?");
    expect(screenText({ display: { type: "seven-segment", componentId: "display" }, buffer: null, cpuState: { displayDigits: [0x77, 0x7c, 0x00, 0x06] } })).toEqual({
      kind: "digits",
      text: "Ab 1",
      segments: ["01110111", "01111100", "00000000", "00000110"],
    });
  });

  it("reads a front panel's lamps", () => {
    // MEMR, M1 and WO: a fetch, which is where a stopped 8080 sits.
    expect(screenText({ display: { type: "front-panel", componentId: "panel" }, buffer: null, cpuState: { addressBus: 0x8001, dataBus: 0xa5, statusLeds: 0x45, panelSwitches: 0x0100 } })).toEqual({
      kind: "lamps",
      address: "1000000000000001",
      data: "10100101",
      status: "01000101",
      lit: ["MEMR", "M1", "WO"],
      switches: "0000000100000000",
    });
  });

  it("says when a machine has no display", () => {
    expect(screenText({ display: undefined, buffer: null, cpuState: {} })).toMatchObject({ kind: "none" });
  });
});

/*
 * What a screen reader is read of a screen: its lines, without the blank
 * that pads each to the screen's width and without the empty lines under the
 * last one. A TRS-80 screen is 1024 cells, and "READY" is five of them.
 */
describe("screenReaderText", () => {
  const trs80 = (buffer: Uint8Array) => screenText({ display: { type: "video-ram", componentId: "video-ram" }, buffer, cpuState: {} });

  it("is the screen's lines with the padding taken off", () => {
    const buffer = bytes("READY", 1024);
    buffer.set(Array.from(">LIST", (char) => char.charCodeAt(0)), 64);

    expect(screenReaderText(trs80(buffer))).toBe("READY\n>LIST");
  });

  it("keeps an empty line between two that are not", () => {
    const buffer = bytes("ONE", 1024);
    buffer.set(Array.from("THREE", (char) => char.charCodeAt(0)), 128);

    expect(screenReaderText(trs80(buffer))).toBe("ONE\n\nTHREE");
  });

  it("is empty for an empty screen", () => {
    expect(screenReaderText(trs80(new Uint8Array(1024).fill(0x20)))).toBe("");
  });

  it("is nothing for a display that is not a screen of text: those are on the page already", () => {
    expect(screenReaderText(screenText({ display: { type: "seven-segment", componentId: "display" }, buffer: null, cpuState: { displayDigits: [0x3f] } }))).toBeNull();
    expect(screenReaderText(screenText({ display: undefined, buffer: null, cpuState: {} }))).toBeNull();
  });
});
