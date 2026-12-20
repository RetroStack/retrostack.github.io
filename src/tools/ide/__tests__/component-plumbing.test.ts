/**
 * Three pieces of shared component plumbing that every machine depends on and none of
 * them had a test: the config range parser, the terminal buffer, and the FDC's status
 * register.
 */
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { TerminalBuffer } from "@/tools/ide/lib/core/emulator/components/generic/terminal-buffer";
import { KeyboardMatrix } from "@/tools/ide/lib/core/emulator/components/generic/keyboard-matrix";
import { VideoRAM } from "@/tools/ide/lib/core/emulator/components/generic/video-ram";
import { Apple1ACI } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-aci";
import { Apple1IO } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-io";
import { Trs80IO } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-io";
import { WD1771 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1771";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";

// The TRS-80 disk format parsers register at plugin load, not at module load.
registerAllPlugins();

describe("parseComponentRange", () => {
  it("reads the { start, size } form", () => {
    expect(parseComponentRange({ start: "0x4000", size: "0x1000" })).toEqual({
      start: 0x4000,
      size: 0x1000,
    });
  });

  it("reads the { startAddress, endAddress } form inclusively", () => {
    expect(parseComponentRange({ startAddress: "0x37E0", endAddress: "0x37EF" })).toEqual({
      start: 0x37e0,
      size: 0x10,
    });
  });

  it("falls back to the caller's default size when start is given without one", () => {
    // This used to reach parseNum(undefined), where `v.trim()` throws a TypeError — and
    // the default the caller passed was skipped entirely on this branch.
    expect(parseComponentRange({ start: "0x8004" }, { size: 4 })).toEqual({
      start: 0x8004,
      size: 4,
    });
  });

  it("falls back to the default size on the startAddress branch too", () => {
    expect(parseComponentRange({ startAddress: 0x100 }, { size: 16 })).toEqual({
      start: 0x100,
      size: 16,
    });
  });

  it("uses both defaults when the config says nothing", () => {
    expect(parseComponentRange({}, { start: 0x1000, size: 0x20 })).toEqual({
      start: 0x1000,
      size: 0x20,
    });
  });

  it("rejects a value it cannot parse rather than producing NaN", () => {
    // A NaN size makes SystemBus's `for (addr = start; addr < start + size; addr++)` run
    // zero times, so the component silently disappears from the address map.
    expect(() => parseComponentRange({ start: "banana", size: 4 })).toThrow(/start/);
    expect(() => parseComponentRange({ start: 0, size: {} as never })).toThrow(/size/);
  });
});

describe("the components that read their own address", () => {
  // Four of them parsed `start` by hand - decimal unless it began 0x - and
  // took `size` as it came, so a size written "0x0400" stayed a string.
  it.each([
    ["the keyboard matrix", () => new KeyboardMatrix("kb", { start: "3800h", size: "0x0400" }), 0x3800, 0x0400],
    ["the video RAM", () => new VideoRAM("vram", { start: "$3C00", size: "0x0400" }), 0x3c00, 0x0400],
    ["the Apple I cassette interface", () => new Apple1ACI("aci", { start: "C000h", size: "0x0100" }), 0xc000, 0x0100],
    ["the Apple I keyboard and display", () => new Apple1IO("io", { start: "$D010", size: "0x04" }), 0xd010, 4],
  ] as const)("%s takes its start and size in any form a config is written in", (_name, make, start, size) => {
    const component = make();
    expect([component.start, component.size]).toStrictEqual([start, size]);
  });

  it.each([
    ["the keyboard matrix", () => new KeyboardMatrix("kb", { start: "0x3800" }), 256],
    ["the video RAM", () => new VideoRAM("vram", { start: "0x3C00", cols: 64, rows: 16 }), 1024],
    ["the Apple I cassette interface", () => new Apple1ACI("aci", { start: "0xC000" }), 0x100],
    ["the Apple I keyboard and display", () => new Apple1IO("io", { start: "0xD010" }), 4],
  ] as const)("%s keeps its own size when the config gives none", (_name, make, size) => {
    expect(make().size).toBe(size);
  });

  it("refuses an address that is not a number, where it used to sit at whatever the digits began with", () => {
    expect(() => new KeyboardMatrix("kb", { start: "38zz", size: "0x0400" })).toThrow(/"start" is not a valid number/);
  });
});

describe("a machine reset with a tape in the deck", () => {
  /*
   * A reset does not rewind a tape. Both decks zeroed their tape's clock on
   * reset and left its place on the tape where it was: the tape then gave
   * nothing until the clock had caught up with where it stood, and went on
   * from the middle; the panel showed it back at the start meanwhile. A reset
   * while recording wrote the rest of the tape before the first.
   */
  const TAPE = [100, 200, 300, 400, 500, 600].map((tState, index) => ({ tState, level: index % 2 === 0 }));

  it("leaves the TRS-80's tape where it stood, and playing on from there", () => {
    const io = new Trs80IO("io", {});
    io.loadTransitions(TAPE);
    io.ioWrite(0xff, 0x04); // motor on
    io.tick(250);

    io.reset();
    expect((io.getState() as { cassettePosition: number }).cassettePosition).toBe(250);

    // The reset stopped the motor, as it does; started again, the tape goes on.
    io.ioWrite(0xff, 0x04);
    io.tick(60);
    expect(io.ioRead(0xff)! & 0x80).toBe(0x80); // past 300: high
    io.tick(100);
    expect(io.ioRead(0xff)! & 0x80).toBe(0x00); // past 400: low
  });

  it("leaves the Apple I's tape where it stood, and playing on from there", () => {
    const aci = new Apple1ACI("aci", { start: "0xC000", size: "0x0100" });
    aci.loadTransitions(TAPE);
    aci.tick(250);

    aci.reset();
    expect((aci.getState() as { cassettePosition: number }).cassettePosition).toBe(250);

    aci.tick(60);
    expect(aci.read(0xc081)).toBe(0x80);
    aci.tick(100);
    expect(aci.read(0xc081)).toBe(0x00);
  });

  it("keeps a recording in order when the reset comes in the middle of it", () => {
    const aci = new Apple1ACI("aci", { start: "0xC000", size: "0x0100" });
    aci.startRecording();
    aci.tick(100);
    aci.write(0xc000, 0);
    aci.tick(100);

    aci.reset();
    aci.tick(100);
    aci.write(0xc000, 0);

    const recorded = (aci as unknown as { tape: { stopRecording(): { tState: number }[] } }).tape.stopRecording();
    expect(recorded.map((transition) => transition.tState)).toEqual([100, 300]);
  });
});

describe("TerminalBuffer", () => {
  const read = (tb: TerminalBuffer, row: number, len: number) =>
    String.fromCharCode(...tb.data.slice(row * tb.cols, row * tb.cols + len));

  it("treats CR as a carriage return, not a newline", () => {
    // CR and LF both did the full newline, so every CR/LF pair advanced two lines and the
    // output came out double-spaced.
    const tb = new TerminalBuffer(20, 4);
    for (const ch of "AB") tb.putChar(ch.charCodeAt(0));
    tb.putChar(0x0d);
    expect(tb.cursorX).toBe(0);
    expect(tb.cursorY).toBe(0);
  });

  it("treats LF as a line feed, not a carriage return", () => {
    const tb = new TerminalBuffer(20, 4);
    for (const ch of "AB") tb.putChar(ch.charCodeAt(0));
    tb.putChar(0x0a);
    expect(tb.cursorY).toBe(1);
    expect(tb.cursorX).toBe(2);
  });

  it("puts a CR/LF pair on exactly the next line", () => {
    const tb = new TerminalBuffer(20, 4);
    for (const ch of "HI") tb.putChar(ch.charCodeAt(0));
    tb.putChar(0x0d);
    tb.putChar(0x0a);
    for (const ch of "YO") tb.putChar(ch.charCodeAt(0));

    expect(read(tb, 0, 2)).toBe("HI");
    expect(read(tb, 1, 2)).toBe("YO");
    expect(read(tb, 2, 2)).toBe("  ");
  });

  it("erases the character under the cursor on backspace", () => {
    const tb = new TerminalBuffer(20, 4);
    for (const ch of "CAT") tb.putChar(ch.charCodeAt(0));
    tb.putChar(0x08);
    expect(tb.cursorX).toBe(2);
    expect(read(tb, 0, 3)).toBe("CA ");
  });

  it("backs up onto the previous line at column 0", () => {
    const tb = new TerminalBuffer(4, 4);
    for (const ch of "ABCDE") tb.putChar(ch.charCodeAt(0)); // wraps after 4
    expect({ x: tb.cursorX, y: tb.cursorY }).toEqual({ x: 1, y: 1 });
    tb.putChar(0x08); // erases E, back to column 0
    tb.putChar(0x08); // used to do nothing at all
    expect({ x: tb.cursorX, y: tb.cursorY }).toEqual({ x: 3, y: 0 });
    expect(read(tb, 0, 4)).toBe("ABC ");
  });

  it("treats DEL as a backspace", () => {
    const tb = new TerminalBuffer(20, 4);
    for (const ch of "XY") tb.putChar(ch.charCodeAt(0));
    tb.putChar(0x7f);
    expect(read(tb, 0, 2)).toBe("X ");
  });

  it("does nothing on backspace at the very start", () => {
    const tb = new TerminalBuffer(20, 4);
    tb.putChar(0x08);
    expect({ x: tb.cursorX, y: tb.cursorY }).toEqual({ x: 0, y: 0 });
  });

  it("scrolls rather than writing off the bottom", () => {
    const tb = new TerminalBuffer(4, 2);
    for (const ch of "A\r\nB\r\n") tb.putChar(ch.charCodeAt(0));
    // "A" scrolled off; "B" is now the top line and the cursor stayed on the last row.
    expect(read(tb, 0, 1)).toBe("B");
    expect(tb.cursorY).toBe(1);
    expect(tb.cursorX).toBe(0);
  });
});

describe("FDC status register", () => {
  const STATUS = 0x37ec;
  const CMD = 0x37ec;
  const DATA = 0x37ef;

  function loadedFdc() {
    const fdc = new WD1771("fdc", { start: "0x37E0", size: "0x10" });
    fdc.loadDisk(0, new Uint8Array(35 * 10 * 256), "jv1");
    return fdc;
  }

  it("reports TRACK 0 and HEAD LOADED after a Type I command", () => {
    const fdc = loadedFdc();
    fdc.write(CMD, 0x00); // Restore
    for (let i = 0; i < 200; i++) fdc.tick(1780);
    const status = fdc.read(STATUS)!;
    expect(status & 0x04).toBe(0x04); // TRACK 0
    expect(status & 0x20).toBe(0x20); // HEAD LOADED
  });

  it("does not report LOST DATA after a Type II command just because the head is at track 0", () => {
    // Bits 2 and 5 are TRACK 0 / HEAD LOADED after a Type I but LOST DATA / RECORD TYPE
    // after a Type II. Setting them unconditionally told every driver that a sector read
    // had lost data, whenever the head happened to be sitting on track 0.
    const fdc = loadedFdc();
    fdc.write(CMD, 0x00); // Restore — head to track 0
    for (let i = 0; i < 200; i++) fdc.tick(1780);
    expect(fdc.read(STATUS)! & 0x04).toBe(0x04);

    fdc.write(DATA, 0x00);
    fdc.write(0x37ee, 0x01); // sector 1
    fdc.write(CMD, 0x88); // Read Sector
    for (let i = 0; i < 200; i++) fdc.tick(1780);

    expect(fdc.read(STATUS)! & 0x04).toBe(0); // LOST DATA must be clear
    expect(fdc.read(STATUS)! & 0x20).toBe(0); // RECORD TYPE must be clear
  });

  it("returns to Type I status after a Force Interrupt", () => {
    const fdc = loadedFdc();
    fdc.write(CMD, 0x88); // Read Sector
    fdc.write(CMD, 0xd0); // Force Interrupt
    const status = fdc.read(STATUS)!;
    expect(status & 0x04).toBe(0x04);
    expect(status & 0x20).toBe(0x20);
  });
});
