/**
 * A built program as a file a machine can load.
 *
 * Download Binary wrote the bytes and nothing else. The assembler knows
 * where each stretch of them goes, and a file of bytes alone has lost it: a
 * C64 cannot LOAD it, a TRS-80's DOS cannot run it, and a monitor that takes
 * Intel HEX or S-records has nothing to take.
 *
 * PRG as the C64 has it: the load address, low byte first, then the bytes.
 * CMD as trs-80.com's page on TRS-80 file formats gives it: a load block is
 * 01, a length that is the data plus its two address bytes modulo 256, the
 * address low byte first, and at most 256 bytes of data; the transfer
 * address is 02 02 and the address, and comes last.
 */
import { PROGRAM_FORMATS, PROGRAM_FORMAT_IDS, programFile } from "@/tools/ide/lib/program-formats";
import { parseIntelHex } from "@/core/lib/rom/intelHexParser";
import { parseSRecord } from "@/core/lib/rom/sRecordParser";

const bytes = (...values: number[]) => new Uint8Array(values);
/** A run of bytes that count up from `first`. */
const run = (length: number, first = 0) => Uint8Array.from({ length }, (_, n) => (first + n) & 0xff);
const text = (file: Uint8Array) => new TextDecoder().decode(file);

/** JP 7000H, assembled for 7000H. */
const ONE = { origin: 0x7000, segments: [{ address: 0x7000, bytes: bytes(0xc3, 0x00, 0x70) }] };
/** Code at 7000H and a table at 7010H, with nothing assembled between. */
const TWO = { origin: 0x7000, segments: [{ address: 0x7000, bytes: bytes(0xc3, 0x00, 0x70) }, { address: 0x7010, bytes: bytes(0xaa, 0xbb) }] };

describe("the formats a program can be downloaded in", () => {
  it("are the raw bytes, a C64 PRG, a TRS-80 CMD, Intel HEX and Motorola S19", () => {
    expect(PROGRAM_FORMAT_IDS).toEqual(["bin", "prg", "cmd", "hex", "s19"]);
    expect(PROGRAM_FORMAT_IDS.map((id) => PROGRAM_FORMATS[id].extension)).toEqual(["bin", "prg", "cmd.bin", "hex", "s19"]);
    // The two that are text can be read as they are.
    expect(PROGRAM_FORMAT_IDS.filter((id) => PROGRAM_FORMATS[id].text)).toEqual(["hex", "s19"]);
  });
});

/*
 * A TRS-80 load module is called a CMD file, and on a TRS-80 its name ends
 * /CMD. Saved from a browser as name.cmd it is, to Windows, a script: opened
 * there it is run by the command interpreter, a line at a time, and what a
 * program's bytes are is up to whoever wrote the program, which may have
 * come by a shared link. It is saved under a name Windows does not run.
 */
describe("the name a program is saved under", () => {
  /** The endings Windows runs when a file is opened. */
  const RUN_BY_WINDOWS = ["cmd", "bat", "com", "exe", "scr", "pif", "msi", "msp", "cpl", "hta", "lnk", "reg", "vbs", "vbe", "js", "jse", "wsf", "wsh", "ps1", "jar"];

  it.each(PROGRAM_FORMAT_IDS.map((id) => [id, PROGRAM_FORMATS[id].extension] as const))("ends, for %s, in something Windows does not run: .%s", (_id, extension) => {
    expect(RUN_BY_WINDOWS).not.toContain(extension.split(".").at(-1)!.toLowerCase());
  });

  it("says, for the CMD, why it is not named .cmd and what to do about it", () => {
    expect(PROGRAM_FORMATS.cmd.extension).toBe("cmd.bin");
    expect(PROGRAM_FORMATS.cmd.description).toContain("Windows runs a file named .cmd as a script");
  });
});

describe("the raw bytes", () => {
  it("are the program as one image from its lowest address, zero where nothing was assembled: what it was", () => {
    expect([...programFile(ONE, "bin")]).toEqual([0xc3, 0x00, 0x70]);
    expect([...programFile(TWO, "bin")]).toEqual([0xc3, 0x00, 0x70, ...new Array<number>(13).fill(0), 0xaa, 0xbb]);
  });
});

describe("a Commodore PRG", () => {
  it("is the load address, low byte first, and then the bytes", () => {
    const program = { origin: 0xc000, segments: [{ address: 0xc000, bytes: bytes(0xa9, 0x0f, 0x60) }] };

    expect([...programFile(program, "prg")]).toEqual([0x00, 0xc0, 0xa9, 0x0f, 0x60]);
  });

  it("loads from the lowest address the program has, whichever stretch was written first", () => {
    const program = { origin: 0x0810, segments: [{ address: 0x0810, bytes: bytes(0x60) }, { address: 0x0801, bytes: bytes(0x0b, 0x08) }] };

    expect([...programFile(program, "prg")].slice(0, 4)).toEqual([0x01, 0x08, 0x0b, 0x08]);
    expect(programFile(program, "prg")).toHaveLength(2 + 16);
  });
});

describe("a TRS-80 CMD", () => {
  it("is a load block for the bytes and the address they go to, and then the transfer address", () => {
    expect([...programFile(ONE, "cmd")]).toEqual([
      // A load block: its length is the three bytes of data and the two of the address.
      0x01, 0x05, 0x00, 0x70, 0xc3, 0x00, 0x70,
      // The transfer address: where to start.
      0x02, 0x02, 0x00, 0x70,
    ]);
  });

  it("has a load block for each stretch of the program, at its own address: nothing is written between them", () => {
    expect([...programFile(TWO, "cmd")]).toEqual([0x01, 0x05, 0x00, 0x70, 0xc3, 0x00, 0x70, 0x01, 0x04, 0x10, 0x70, 0xaa, 0xbb, 0x02, 0x02, 0x00, 0x70]);
  });

  it("carries at most 256 bytes in a block, whose length byte then reads 2", () => {
    const file = programFile({ origin: 0x5200, segments: [{ address: 0x5200, bytes: run(300) }] }, "cmd");

    // 256 bytes at 5200H, 44 at 5300H, and the transfer address.
    expect([...file.subarray(0, 4)]).toEqual([0x01, 0x02, 0x00, 0x52]);
    expect([...file.subarray(4, 4 + 256)]).toEqual([...run(256)]);
    expect([...file.subarray(260, 264)]).toEqual([0x01, 44 + 2, 0x00, 0x53]);
    expect([...file.subarray(264, 264 + 44)]).toEqual([...run(44, 256)]);
    expect([...file.subarray(308)]).toEqual([0x02, 0x02, 0x00, 0x52]);
  });

  it.each([
    [254, 0x00],
    [255, 0x01],
    [256, 0x02],
    [253, 0xff],
  ])("counts a block of %i bytes as %i: the data and its address, modulo 256", (length, count) => {
    const file = programFile({ origin: 0x6000, segments: [{ address: 0x6000, bytes: run(length) }] }, "cmd");

    expect(file[1]).toBe(count);
    expect(file).toHaveLength(4 + length + 4);
  });

  it("starts where the program starts, not at its lowest address", () => {
    const program = { origin: 0x7010, segments: [{ address: 0x7010, bytes: bytes(0xc9) }, { address: 0x7000, bytes: bytes(0x00) }] };

    expect([...programFile(program, "cmd")].slice(-4)).toEqual([0x02, 0x02, 0x10, 0x70]);
  });
});

describe("Intel HEX", () => {
  it("is a record for the bytes at their address, with its checksum, and the end record", () => {
    // 03 bytes at 7000, type 00, C3 00 70; all of it and the checksum add up to nothing.
    expect(text(programFile(ONE, "hex"))).toBe(":03700000C300705A\n:00000001FF\n");
  });

  it("gives each stretch of the program its own records, and one end: what lies between is not written", () => {
    const file = text(programFile(TWO, "hex"));

    expect(file).toBe(":03700000C300705A\n:02701000AABB19\n:00000001FF\n");
    // Read back: the bytes are where they were assembled for, and the gap is not zeros.
    const read = parseIntelHex(file);
    expect(read.startAddress).toBe(0x7000);
    expect([...read.data.subarray(0, 3)]).toEqual([0xc3, 0x00, 0x70]);
    expect(read.data[3]).toBe(0xff);
    expect([...read.data.subarray(0x10)]).toEqual([0xaa, 0xbb]);
  });

  it("has checksums a reader accepts, a line of sixteen bytes after another", () => {
    const file = text(programFile({ origin: 0x0100, segments: [{ address: 0x0100, bytes: run(40) }] }, "hex"));

    expect(file.trimEnd().split("\n")).toHaveLength(3 + 1);
    expect([...parseIntelHex(file).data]).toEqual([...run(40)]);
  });
});

describe("Motorola S19", () => {
  it("is S1 records for the bytes at their addresses, and an S9 that says where to start", () => {
    const file = text(programFile(TWO, "s19"));

    // S1, a count of 6, the address, the bytes, and the checksum that makes the sum FF.
    expect(file).toBe("S1067000C3007056\nS1057010AABB15\nS90370008C\n");
    const read = parseSRecord(file);
    expect(read.startAddress).toBe(0x7000);
    expect([...read.data.subarray(0, 3)]).toEqual([0xc3, 0x00, 0x70]);
    expect([...read.data.subarray(0x10)]).toEqual([0xaa, 0xbb]);
  });

  it("says where the program starts in its S9, not its lowest address", () => {
    const program = { origin: 0x0110, segments: [{ address: 0x0110, bytes: bytes(0x39) }, { address: 0x0100, bytes: bytes(0x01) }] };

    expect(text(programFile(program, "s19")).trimEnd().split("\n").at(-1)).toBe("S9030110EB");
  });
});
