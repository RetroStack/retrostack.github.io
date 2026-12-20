/**
 * A program with more than one ORG: each stretch of code at the address it
 * was declared for, in the build, the listing, the download and the machine.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { programImage, relocateSegments } from "@/tools/ide/lib/core/assembler/segments";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

const segmentsOf = (source: string, variant: Parameters<typeof assemble>[1] = "z80-zilog") => {
  const result = assemble(source, variant);
  expect(result.errors).toEqual([]);
  return result.segments.map((segment) => ({ address: segment.address, bytes: [...segment.bytes] }));
};

/** Code at 0100h that jumps to a handler at 0038h, declared after it. */
const WITH_HANDLER = `
.ORG 0x0100
start:
  JP handler
  HALT
.ORG 0x0038
handler:
  RET
`;

describe("a program with more than one ORG", () => {
  it("is a segment for each, at the address it declares", () => {
    // It used to come out as one run of bytes at the last ORG, so the
    // handler's RET landed on top of the JP and nothing was at 0100h.
    expect(segmentsOf(WITH_HANDLER)).toEqual([
      { address: 0x0100, bytes: [0xc3, 0x38, 0x00, 0x76] },
      { address: 0x0038, bytes: [0xc9] },
    ]);
  });

  it("starts where its first segment does, and keeps its bytes in the order they were written", () => {
    const result = assemble(WITH_HANDLER, "z80-zilog");

    expect(result.origin).toBe(0x0100);
    expect([...result.binary]).toEqual([0xc3, 0x38, 0x00, 0x76, 0xc9]);
    expect(Object.fromEntries(result.symbols)).toEqual({ START: 0x0100, HANDLER: 0x0038 });
    expect(result.sourceMap.map((entry) => entry.address)).toEqual([0x0100, 0x0103, 0x0038]);
  });

  it("puts a vector at the top of memory, which is what a second ORG is most often for", () => {
    const source = "        ORG $0100\nSTART   LDAA #$01\n        ORG $FFFE\n        FDB START\n";

    expect(segmentsOf(source, "m6800-motorola")).toEqual([
      { address: 0x0100, bytes: [0x86, 0x01] },
      { address: 0xfffe, bytes: [0x01, 0x00] },
    ]);
  });

  it("gives code before the first ORG a segment of its own, at zero", () => {
    expect(segmentsOf("  NOP\n.ORG 0x0200\n  HALT\n")).toEqual([
      { address: 0x0000, bytes: [0x00] },
      { address: 0x0200, bytes: [0x76] },
    ]);
  });

  it("makes no segment of an ORG that nothing follows", () => {
    expect(segmentsOf(".ORG 0x0100\n.ORG 0x0200\n  NOP\n.ORG 0x0300\n")).toEqual([{ address: 0x0200, bytes: [0x00] }]);
  });

  it("lists every line at its own address with its own bytes", () => {
    const listing = assemble(WITH_HANDLER, "z80-zilog").listing!.split("\n");

    expect(listing.filter((line) => /^[0-9A-F]{4} /.test(line)).map((line) => line.replace(/\s+/g, " ").trim())).toEqual([
      "0100 C3 38 00 JP handler",
      "0103 76 HALT",
      "0038 C9 RET",
    ]);
  });
});

describe("a program with one ORG, or none", () => {
  it("is one segment: its bytes at its origin, as before", () => {
    const result = assemble(".ORG 0x8000\n  NOP\n  HALT\n", "z80-zilog");

    expect(result.origin).toBe(0x8000);
    expect([...result.binary]).toEqual([0x00, 0x76]);
    expect(result.segments).toEqual([{ address: 0x8000, bytes: new Uint8Array([0x00, 0x76]) }]);
    expect(segmentsOf("  NOP\n")).toEqual([{ address: 0, bytes: [0x00] }]);
  });

  it("is no segment at all when it assembles to nothing", () => {
    expect(segmentsOf(".ORG 0x8000\n")).toEqual([]);
    expect(assemble(".ORG 0x8000\n", "z80-zilog").origin).toBe(0x8000);
  });
});

describe("the binary file of a build", () => {
  const segment = (address: number, ...bytes: number[]) => ({ address, bytes: new Uint8Array(bytes) });

  it("is the segment itself when there is one", () => {
    expect(programImage([segment(0x8000, 1, 2, 3)])).toEqual({ address: 0x8000, bytes: new Uint8Array([1, 2, 3]) });
  });

  it("runs from the lowest address to the highest, with zero bytes where nothing was assembled", () => {
    expect(programImage([segment(0x0104, 4, 5), segment(0x0100, 1)])).toEqual({ address: 0x0100, bytes: new Uint8Array([1, 0, 0, 0, 4, 5]) });
  });

  it("has the later segment where two cover the same address", () => {
    expect(programImage([segment(0x0100, 1, 2, 3), segment(0x0101, 9)])).toEqual({ address: 0x0100, bytes: new Uint8Array([1, 9, 3]) });
  });

  it("is empty for a build with no segments", () => {
    expect(programImage([])).toEqual({ address: 0, bytes: new Uint8Array(0) });
  });
});

describe("loading a build at another address than its origin", () => {
  const segments = [{ address: 0x0100, bytes: new Uint8Array([1]) }, { address: 0xfffe, bytes: new Uint8Array([2]) }];

  it("moves every segment by the same distance, so the program keeps its shape", () => {
    expect(relocateSegments(segments, 0x0100, 0x0300).map((segment) => segment.address)).toEqual([0x0300, 0x01fe]);
  });

  it("moves nothing when the address is the origin", () => {
    expect(relocateSegments(segments, 0x0100, 0x0100)).toEqual(segments);
  });
});

describe("a build loaded into a machine", () => {
  const altair = readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/altair8800.json"), "utf8");

  beforeAll(loadInProcessWorker);

  it("has each segment where it belongs, and starts at the first", async () => {
    const { session, disconnect } = connectInProcessEmulator();
    try {
      session.loadMachine(altair);
      const result = assemble("        ORG 0100H\nSTART:  NOP\n        ORG 0FFF0H\n        DW START\n", "i8080-intel");
      expect(result.errors).toEqual([]);

      session.loadSegments(result.segments);

      const read = async (address: number, length: number) => {
        const answer = await session.request({ type: "readMemory", address, length });
        return answer.type === "memoryData" ? [...new Uint8Array(answer.data)] : null;
      };
      expect(await read(0x0100, 1)).toEqual([0x00]);
      expect(await read(0xfff0, 2)).toEqual([0x00, 0x01]);

      // One step from where the build starts is the NOP at 0100h, not whatever follows the vector.
      session.step();
      expect(useEmulatorStore.getState().cpuState).toMatchObject({ pc: 0x0101 });
    } finally {
      disconnect();
    }
  });
});
