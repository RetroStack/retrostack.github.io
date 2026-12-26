/**
 * What kind of file a disassembler has been handed, and where its bytes load.
 *
 * The page's picker offers .hex, .prg and .com, and every file was taken for
 * bytes that load at 0000: an Intel HEX file was disassembled as the ASCII of
 * its text, a PRG's two bytes of load address as its first instruction, and
 * a CP/M program a page away from where it runs.
 *
 * A CMD's records as trs-80.com's page on TRS-80 file formats gives them.
 */
import { CONTAINER_LABELS, openContainer } from "@/tools/ide/lib/disassembler/containers";
import { programFile } from "@/tools/ide/lib/program-formats";

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (lines: string[]) => new TextEncoder().encode(lines.join("\n") + "\n");
/** JP 7000H. */
const CODE = [0xc3, 0x00, 0x70];

describe("bytes that say nothing", () => {
  it("are taken as they are, with no address: that is whoever opened them's to give", () => {
    expect(openContainer("game.rom", bytes(...CODE))).toEqual({ container: "raw", bytes: bytes(...CODE), address: null, entry: null });
    expect(openContainer("noname", bytes(...CODE)).container).toBe("raw");
  });

  it("stay bytes under a name that promises more than the file holds", () => {
    // A .hex that is no Intel HEX, a .cmd that is a Windows script, a .prg too short to have an address.
    expect(openContainer("table.hex", bytes(0x3a, 0x00, 0x40)).container).toBe("raw");
    expect(openContainer("build.cmd", new TextEncoder().encode("@echo off\r\n")).container).toBe("raw");
    expect(openContainer("stub.prg", bytes(0x01)).container).toBe("raw");
  });
});

describe("an Intel HEX file", () => {
  const HEX = [":03700000C300705A", ":02701000AABB19", ":00000001FF"];

  it("is known by what it holds, and gives its bytes and the address they load at", () => {
    const opened = openContainer("anything.bin", text(HEX));

    expect(opened).toMatchObject({ container: "intel-hex", address: 0x7000, entry: null });
    expect([...opened.bytes.subarray(0, 3)]).toEqual(CODE);
    expect([...opened.bytes.subarray(0x10)]).toEqual([0xaa, 0xbb]);
  });

  it("is refused with the reader's reason when it is damaged: it is not then listed as the ASCII of its text", () => {
    expect(() => openContainer("game.hex", text([":03700000C3007000", ":00000001FF"]))).toThrow("Intel HEX parse error at line 1: Checksum mismatch: expected 5A, got 00");
  });

  it("is refused when it describes more than a 16-bit address reaches", () => {
    // One byte at 0000 and one at 1:0000.
    expect(() => openContainer("big.hex", text([":01000000AA55", ":020000040001F9", ":01000000AA55", ":00000001FF"]))).toThrow("Data too large: 65,537 bytes is over the 64 KB limit");
  });
});

describe("a Motorola S-record file", () => {
  it("gives its bytes, the address they load at, and where its last record says to start", () => {
    const opened = openContainer("monitor.s19", text(["S1067000C3007056", "S1057010AABB15", "S90370008C"]));

    expect(opened).toMatchObject({ container: "s-record", address: 0x7000, entry: 0x7000 });
    expect([...opened.bytes.subarray(0, 3)]).toEqual(CODE);
  });
});

describe("a Commodore PRG", () => {
  it("is known by its name: its first two bytes are the address, and the rest the program", () => {
    expect(openContainer("GAME.PRG", bytes(0x01, 0x08, 0xa9, 0x00, 0x60))).toEqual({ container: "prg", bytes: bytes(0xa9, 0x00, 0x60), address: 0x0801, entry: null });
  });
});

describe("a CP/M COM", () => {
  it("is known by its name, and loads at 0100", () => {
    expect(openContainer("zork.com", bytes(...CODE))).toEqual({ container: "com", bytes: bytes(...CODE), address: 0x0100, entry: null });
  });
});

describe("a TRS-80 CMD", () => {
  it("gives the bytes of its load blocks where they go, and the address its transfer record starts at", () => {
    const file = bytes(0x01, 0x05, 0x00, 0x70, ...CODE, 0x02, 0x02, 0x00, 0x70);

    expect(openContainer("game.cmd", file)).toEqual({ container: "cmd", bytes: bytes(...CODE), address: 0x7000, entry: 0x7000 });
  });

  it("joins its blocks into one image from the lowest address, zero where no block loads", () => {
    const file = bytes(0x01, 0x04, 0x10, 0x70, 0xaa, 0xbb, 0x01, 0x05, 0x00, 0x70, ...CODE, 0x02, 0x02, 0x10, 0x70);
    const opened = openContainer("game.cmd", file);

    expect(opened).toMatchObject({ container: "cmd", address: 0x7000, entry: 0x7010 });
    expect([...opened.bytes]).toEqual([...CODE, ...new Array<number>(13).fill(0), 0xaa, 0xbb]);
  });

  it("reads a block's length as the page has it: 2 is 256 bytes, 0 is 254 and 1 is 255", () => {
    for (const [count, length] of [[0x02, 256], [0x00, 254], [0x01, 255], [0x03, 1]] as const) {
      const data = new Array<number>(length).fill(0x76);
      const opened = openContainer("game.cmd", bytes(0x01, count, 0x00, 0x52, ...data, 0x02, 0x02, 0x00, 0x52));
      expect(opened.bytes).toHaveLength(length);
    }
  });

  it("passes over a name record and the records a loader ignores, and stops at the transfer record", () => {
    const name = [0x05, 0x06, ...new TextEncoder().encode("GAME  ")];
    const ignored = [0x1f, 0x02, 0xde, 0xad];
    const file = bytes(...name, ...ignored, 0x01, 0x05, 0x00, 0x70, ...CODE, 0x02, 0x02, 0x00, 0x70, 0x00, 0x00, 0x00);

    expect(openContainer("game.cmd", file)).toEqual({ container: "cmd", bytes: bytes(...CODE), address: 0x7000, entry: 0x7000 });
  });

  it("is what the IDE's own CMD download reads back as", () => {
    const program = { origin: 0x5200, segments: [{ address: 0x5200, bytes: Uint8Array.from({ length: 300 }, (_, n) => n & 0xff) }] };
    // Under the name it is saved with, which ends .cmd.bin so that Windows does not run it.
    const opened = openContainer("trs80-model1.cmd.bin", programFile(program, "cmd"));

    expect(opened).toMatchObject({ container: "cmd", address: 0x5200, entry: 0x5200 });
    expect([...opened.bytes]).toEqual([...program.segments[0]!.bytes]);
  });

  it("is refused when a record runs past the end of the file, or is of a type no loader reads", () => {
    expect(() => openContainer("game.cmd", bytes(0x01, 0x05, 0x00, 0x70, 0xc3))).toThrow("This TRS-80 CMD is cut short: the record at byte 0 runs past the end of the file.");
    expect(() => openContainer("game.cmd", bytes(0x01, 0x05, 0x00, 0x70, ...CODE, 0x40, 0x02, 0x00, 0x00))).toThrow("This TRS-80 CMD has a record of type 40 at byte 7, which no loader reads.");
  });
});

describe("what each is called", () => {
  it("has a name for the page to show", () => {
    expect(CONTAINER_LABELS).toEqual({ raw: "Raw binary", "intel-hex": "Intel HEX", "s-record": "Motorola S-record", prg: "Commodore PRG", com: "CP/M COM", cmd: "TRS-80 CMD" });
  });
});
