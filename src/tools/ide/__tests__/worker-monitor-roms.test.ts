/**
 * Where the KIM-1 and the SWTPC 6800 find their monitors: the CPU's vectors
 * are at the top of memory, and on both boards what answers there is the
 * monitor ROM again, because the address lines that would tell the two
 * places apart are not decoded.
 *
 * The maps are the boards', as MAME's kim1.cpp and swtpc.cpp have them. The
 * first two suites stand a few bytes in for each monitor, doing what the real
 * one does first; the last runs the real ones where they are on disk.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import { romsPresent } from "@/tools/ide/__tests__/helpers/roms";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

const machine = (id: string) => readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${id}.json`), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  ({ session, disconnect } = connectInProcessEmulator());
});

afterEach(() => {
  disconnect();
  jest.restoreAllMocks();
});

const pc = () => {
  session.send({ type: "refreshDebugInfo" });
  return (useEmulatorStore.getState().cpuState as { pc: number }).pc;
};

const read = async (address: number, length = 1) => {
  const answer = await session.request({ type: "readMemory", address, length });
  return answer.type === "memoryData" ? [...new Uint8Array(answer.data)] : [];
};

const reset = () => session.send({ type: "cpuReset" });

/** A ROM image of `size` bytes with `code` at its start and `tail` as its last bytes. */
const rom = (size: number, code: number[], tail: number[]) => {
  const image = new Uint8Array(size).fill(0xff);
  image.set(code, 0);
  image.set(tail, size - tail.length);
  return image;
};

describe("the KIM-1's monitor", () => {
  // The two 6530s' ROMs are 1800-1FFF and nothing decodes A13-A15, so the
  // 6502 reads its vectors at FFFA-FFFF out of 1FFA-1FFF. The monitor keeps
  // its variables, and the vectors it hands NMI and IRQ on through, in the
  // 6530s' own RAM at 1780-17FF.
  const standIn = rom(
    0x800,
    [
      0xa2, 0xff, //       1800  LDX #$FF
      0x9a, //             1802  TXS
      0xa9, 0x5a, //       1803  LDA #$5A
      0x8d, 0xfa, 0x17, // 1805  STA $17FA   the NMI vector the monitor keeps in RAM
      0x8d, 0x80, 0x17, // 1808  STA $1780   the other 6530's RAM
      0x4c, 0x0b, 0x18, // 180B  JMP $180B
    ],
    [0x0b, 0x18, 0x00, 0x18, 0x0b, 0x18], // NMI $180B, RESET $1800, IRQ $180B
  );

  beforeEach(() => {
    session.loadMachine(machine("kim1"));
    session.loadRomBuffer("monitor", standIn);
  });

  it("is where reset goes: the vectors at the top of memory are the ROM's last bytes", async () => {
    // Nothing answered at FFFC, so the 6502 read FFFF there and went nowhere.
    expect(await read(0xfffa, 6)).toEqual([0x0b, 0x18, 0x00, 0x18, 0x0b, 0x18]);

    reset();

    expect(pc()).toBe(0x1800);
  });

  it("is the same ROM at F800 as at 1800, and is still a ROM there", async () => {
    expect(await read(0xf800, 3)).toEqual(await read(0x1800, 3));

    // A program that stores to the vector, as the 6502 would.
    session.loadProgram(new Uint8Array([0xa9, 0x12, 0x8d, 0xfc, 0xff]), 0x0200); // LDA #$12 ; STA $FFFC
    session.step();
    session.step();

    expect(await read(0xfffc)).toEqual([0x00]);
  });

  it("has the 6530s' RAM, where the monitor keeps what it must remember", async () => {
    // 1780-17FF answered to nothing: what the monitor stored there was gone.
    reset();
    for (let i = 0; i < 5; i++) session.step();

    expect(await read(0x17fa)).toEqual([0x5a]);
    expect(await read(0x1780)).toEqual([0x5a]);
    expect(pc()).toBe(0x180b);
  });
});

describe("the SWTPC 6800's monitor", () => {
  // SWTBUG is 1K at E000 and repeats to the top of memory, so the 6800 reads
  // its vectors at FFF8-FFFF out of E3F8-E3FF. Its stack and variables are in
  // the 128 bytes of RAM on the processor board, at A000.
  const standIn = rom(
    0x400,
    [
      0x8e, 0xa0, 0x42, // E000  LDS #$A042   SWTBUG's own stack
      0xbd, 0xe0, 0x09, // E003  JSR $E009
      0x7e, 0xe0, 0x06, // E006  JMP $E006
      0x86, 0x5a, //       E009  LDAA #$5A
      0xb7, 0xa0, 0x00, // E00B  STAA $A000   where SWTBUG keeps the IRQ vector
      0x39, //             E00E  RTS
    ],
    [0xe0, 0x06, 0xe0, 0x06, 0xe0, 0x06, 0xe0, 0x00], // IRQ, SWI, NMI $E006; RESET $E000
  );

  beforeEach(() => {
    session.loadMachine(machine("swtpc6800"));
    session.loadRomBuffer("swtbug", standIn);
  });

  it("is where reset goes: the vectors at the top of memory are the ROM's last bytes", async () => {
    expect(await read(0xfffe, 2)).toEqual([0xe0, 0x00]);

    reset();

    expect(pc()).toBe(0xe000);
  });

  it("repeats every 1K from E000 to the top", async () => {
    for (const copy of [0xe400, 0xf000, 0xfc00]) expect([copy, await read(copy, 3)]).toEqual([copy, [0x8e, 0xa0, 0x42]]);
  });

  it("has the RAM its stack is in: a subroutine comes back", async () => {
    // With nothing at A000 the return address was pushed into nothing, and RTS went to FFFF.
    reset();
    for (let i = 0; i < 5; i++) session.step(); // LDS, JSR, LDAA, STAA, RTS

    expect(pc()).toBe(0xe006);
    expect(await read(0xa000)).toEqual([0x5a]);
  });
});

describe.each([
  { id: "kim1", file: "kim1.rom", component: "monitor", vector: 0xfffc, bigEndian: false, from: 0x1800, to: 0x1fff },
  { id: "swtpc6800", file: "swtbug.rom", component: "swtbug", vector: 0xfffe, bigEndian: true, from: 0xe000, to: 0xffff },
])("the real monitor of the $id", ({ id, file, component, bigEndian, from, to }) => {
  const present = romsPresent(file);

  (present ? it : it.skip)("starts at its own reset vector and is still running in ROM a few thousand instructions later", () => {
    const image = new Uint8Array(readFileSync(path.join(process.cwd(), "public/roms", file)));
    const [first, second] = [image[image.length - (bigEndian ? 2 : 4)]!, image[image.length - (bigEndian ? 1 : 3)]!];
    const entry = bigEndian ? (first << 8) | second : (second << 8) | first;
    session.loadMachine(machine(id));
    session.loadRomBuffer(component, image);

    reset();
    expect(pc()).toBe(entry);

    for (let i = 0; i < 3000; i++) session.step();
    const now = pc();
    expect(now >= from && now <= to ? "in the monitor" : `at ${now.toString(16)}`).toBe("in the monitor");
  });
});
