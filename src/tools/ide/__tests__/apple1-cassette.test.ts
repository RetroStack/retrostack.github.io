/**
 * The Apple I cassette interface: the card, and the tape format.
 *
 * The format is what the card's ROM writes, and the numbers here were taken
 * from it: the ROM run in this emulator at the Apple I's 1.022727 MHz, with
 * every toggle of its output recorded. A header of 592-cycle phases, a start
 * bit of a short phase (180) and a 238-cycle one, then each bit as two equal
 * phases, most significant first: 473 cycles each for a 1 (about 1 kHz), 238
 * for a 0 (about 2 kHz). The first phase of a byte runs a little short
 * (461, 226) for the work done between bytes. MAME's a1cassette.cpp says the
 * same of the bits: "1" at 1000 Hz, "0" at 2000 Hz.
 *
 * The ROM-gated cases at the end hold the codec to the ROM itself.
 */
import { Apple1ACI } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-aci";
import { apple1Decode, apple1Encode } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-encoding";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { Apple1TestHarness } from "@/tools/ide/testing/apple1-harness";
import { romsPresent } from "@/tools/ide/testing/roms";

const CLOCK = 1_022_727;
const HEADER_PHASES = 64 * 256;

/** The time between each transition and the one before it. */
const phases = (transitions: Transition[]) => transitions.slice(1).map((t, i) => t.tState - transitions[i]!.tState);

/** A tape as the ROM writes it, from the phases after its header. */
function tape(afterHeader: number[], headerPhases = HEADER_PHASES): Transition[] {
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;
  for (const phase of [...new Array<number>(headerPhases).fill(592), ...afterHeader]) {
    tState += phase;
    level = !level;
    transitions.push({ tState, level });
  }
  return transitions;
}

describe("the Apple I tape format", () => {
  it("writes a 1 as a 1 kHz cycle and a 0 as a 2 kHz one, most significant bit first", () => {
    // It had them the other way round: a tape made here loaded into a real Apple I with every bit inverted.
    const written = phases(apple1Encode(Uint8Array.of(0xa5), CLOCK));

    // The header, less the phase before the first transition; then the start bit; then 1010 0101.
    expect(written.slice(0, HEADER_PHASES - 1).every((phase) => phase === 592)).toBe(true);
    expect(written.slice(HEADER_PHASES - 1)).toEqual([180, 238, 473, 473, 238, 238, 473, 473, 238, 238, 238, 238, 473, 473, 238, 238, 473, 473]);
  });

  it("scales its timing with the clock", () => {
    const written = phases(apple1Encode(Uint8Array.of(0x80), 2 * CLOCK));

    expect(written.slice(HEADER_PHASES - 1, HEADER_PHASES + 5)).toEqual([360, 476, 946, 946, 476, 476]);
  });

  it("reads a tape the ROM wrote, short first phases and all", () => {
    // A5 00 FF, phase for phase as the ROM put them out.
    const fromRom = [
      180, 238,
      477, 473, 238, 238, 473, 473, 238, 238, 238, 238, 473, 473, 238, 238, 473, 473,
      226, 238, 238, 238, 238, 238, 238, 238, 238, 238, 238, 238, 238, 238, 238, 238,
      461, 473, 473, 473, 473, 473, 473, 473, 473, 473, 473, 473, 473, 473, 473, 473,
    ];

    expect([...apple1Decode(tape(fromRom), CLOCK)]).toEqual([0xa5, 0x00, 0xff]);
  });

  it("reads a tape that was started late, with little of its header left", () => {
    expect([...apple1Decode(tape([180, 238, 473, 473, ...new Array<number>(14).fill(238)], 40), CLOCK)]).toEqual([0x80]);
  });

  it("finds nothing on a tape that is all header", () => {
    expect(apple1Decode(tape([]), CLOCK)).toHaveLength(0);
  });

  it("drops a last byte the tape ran out in the middle of", () => {
    const cut = tape([180, 238, ...new Array<number>(16).fill(473), ...new Array<number>(9).fill(238)]);

    expect([...apple1Decode(cut, CLOCK)]).toEqual([0xff]);
  });
});

describe("the Apple I cassette card", () => {
  it.each([
    ["a read of $C000", (aci: Apple1ACI) => aci.read(0xc000)],
    ["a read of $C07F", (aci: Apple1ACI) => aci.read(0xc07f)],
    ["a read of the tape input at $C081", (aci: Apple1ACI) => aci.read(0xc081)],
    ["a read of $C0FF", (aci: Apple1ACI) => aci.read(0xc0ff)],
    ["a write to $C000", (aci: Apple1ACI) => aci.write(0xc000, 0)],
    ["a write to $C0FF", (aci: Apple1ACI) => aci.write(0xc0ff, 0)],
  ])("toggles its output on %s", (_what, access) => {
    // Only $C000-$C07F did. The ROM writes with `LDY $C000,X` and X running
    // through every value: half of its header went unrecorded, and the second
    // phase of its start bit.
    const aci = new Apple1ACI("aci", { start: "0xC000", size: "0x0100" });
    aci.startRecording();
    aci.tick(100);

    access(aci);
    aci.tick(100);
    access(aci);

    expect((aci.getState() as { flipLevel: boolean }).flipLevel).toBe(false);
    expect(recorded(aci)).toEqual([{ tState: 100, level: true }, { tState: 200, level: false }]);
  });

  it("gives the tape's level at $C081, not its own output's", () => {
    const aci = new Apple1ACI("aci", { start: "0xC000", size: "0x0100" });
    aci.loadTransitions([{ tState: 10, level: true }, { tState: 20, level: false }, { tState: 1000, level: true }]);

    aci.tick(10);
    const high = [aci.read(0xc081), aci.read(0xc081)];
    aci.tick(10);
    const low = [aci.read(0xc081), aci.read(0xc081)];

    expect([high, low]).toEqual([[0x80, 0x80], [0x00, 0x00]]);
  });
});

/** What the card recorded, as its tape holds it. */
function recorded(aci: Apple1ACI): Transition[] {
  return (aci as unknown as { tape: { stopRecording(): Transition[] } }).tape.stopRecording();
}

// public/roms/ is gitignored, so a fresh clone has none of these. Skip rather than fail —
// and testing/__tests__/rom-availability.test.ts says out loud when that happened.
const HAS_ROMS = romsPresent("apple1-wozmon.rom", "apple1-aci-rom.rom");

(!HAS_ROMS ? describe.skip : describe)("the Apple I's own cassette ROM", () => {
  const DATA = [0xa5, 0x00, 0xff, 0x3c, 0x81, 0x7e, 0x01, 0x80];

  /** An Apple I at the cassette ROM's prompt. */
  function atCassettePrompt() {
    const apple = new Apple1TestHarness();
    apple.boot();
    apple.typeLineAndEnter("C100R");
    apple.runMs(300);
    return { apple, aci: apple.machine.getComponent("aci") as unknown as Apple1ACI };
  }

  it("writes a tape that Save Tape reads back as the bytes it wrote", () => {
    const { apple, aci } = atCassettePrompt();
    DATA.forEach((byte, index) => apple.machine.bus.writeByte(0x300 + index, byte));

    aci.startRecording();
    apple.typeLineAndEnter("300.307W");
    apple.runMs(14_000);

    expect([...aci.stopRecording()]).toEqual(DATA);
  });

  it("reads a tape made here into the bytes that were given", () => {
    // Every byte came in inverted: 5A FF 00 ... for A5 00 FF ...
    const { apple, aci } = atCassettePrompt();

    apple.typeLineAndEnter("300.307R");
    aci.loadTape(Uint8Array.from(DATA));
    apple.runMs(20_000);

    expect(DATA.map((_, index) => apple.machine.bus.readByte(0x300 + index))).toEqual(DATA);
  });
});
