import { casToTransitions, transitionsToCas, transitionsToCasFile } from "@/tools/ide/lib/core/emulator/components/trs80/cas-encoding";

const CLOCK_HZ = 1780000;
const BAUD_RATE = 500;

describe("casToTransitions", () => {
  it("produces transitions for empty data (leader + sync only)", () => {
    const transitions = casToTransitions(new Uint8Array(0), CLOCK_HZ, BAUD_RATE);
    // Leader: 256 bytes × 8 bits × 2 transitions = 4096 transitions
    // Sync (0xA5 = 10100101): 4 ones (×4) + 4 zeros (×2) = 24
    expect(transitions.length).toBe(4096 + 24);
  });

  it("produces correct number of transitions for single byte", () => {
    const transitions = casToTransitions(new Uint8Array([0x00]), CLOCK_HZ, BAUD_RATE);
    // Leader: 4096, Sync: 24, Data 0x00: 8 zero bits × 2 = 16
    expect(transitions.length).toBe(4096 + 24 + 16);
  });

  it("produces correct number of transitions for 0xFF byte", () => {
    const transitions = casToTransitions(new Uint8Array([0xFF]), CLOCK_HZ, BAUD_RATE);
    // Leader: 4096, Sync: 24, Data 0xFF: 8 one bits × 4 = 32
    expect(transitions.length).toBe(4096 + 24 + 32);
  });

  it("transitions have monotonically increasing tStates", () => {
    const transitions = casToTransitions(new Uint8Array([0x42]), CLOCK_HZ, BAUD_RATE);
    for (let i = 1; i < transitions.length; i++) {
      expect(transitions[i].tState).toBeGreaterThan(transitions[i - 1].tState);
    }
  });

  it("transitions alternate in level", () => {
    const transitions = casToTransitions(new Uint8Array([0x55]), CLOCK_HZ, BAUD_RATE);
    for (let i = 1; i < transitions.length; i++) {
      expect(transitions[i].level).not.toBe(transitions[i - 1].level);
    }
  });
});

describe("transitionsToCas", () => {
  it("returns empty for empty transitions", () => {
    const result = transitionsToCas([], CLOCK_HZ, BAUD_RATE);
    expect(result.length).toBe(0);
  });

  it("returns empty for transitions without sync byte", () => {
    // Just a few random transitions — no sync
    const result = transitionsToCas(
      [{ tState: 0, level: true }, { tState: 1000, level: false }],
      CLOCK_HZ, BAUD_RATE,
    );
    expect(result.length).toBe(0);
  });
});

describe("round-trip encode → decode", () => {
  it("recovers original single byte", () => {
    const original = new Uint8Array([0x42]);
    const transitions = casToTransitions(original, CLOCK_HZ, BAUD_RATE);
    const decoded = transitionsToCas(transitions, CLOCK_HZ, BAUD_RATE);
    expect(decoded).toEqual(original);
  });

  it("recovers multiple bytes", () => {
    const original = new Uint8Array([0x00, 0xFF, 0xA5, 0x55, 0xAA]);
    const transitions = casToTransitions(original, CLOCK_HZ, BAUD_RATE);
    const decoded = transitionsToCas(transitions, CLOCK_HZ, BAUD_RATE);
    expect(decoded).toEqual(original);
  });

  it("recovers a longer payload", () => {
    const original = new Uint8Array(256);
    for (let i = 0; i < 256; i++) original[i] = i;
    const transitions = casToTransitions(original, CLOCK_HZ, BAUD_RATE);
    const decoded = transitionsToCas(transitions, CLOCK_HZ, BAUD_RATE);
    expect(decoded).toEqual(original);
  });
});

/** A .cas file as the Level II ROM writes a tape, and as other emulators read one: 255 zero bytes, the sync byte, the data. */
const casFile = (...data: number[]) => new Uint8Array([...new Array<number>(255).fill(0x00), 0xa5, ...data]);

describe("a recording, written out as a .cas file", () => {
  const recorded = (bytes: Uint8Array) => transitionsToCasFile(casToTransitions(bytes, CLOCK_HZ, BAUD_RATE), CLOCK_HZ, BAUD_RATE);

  it("carries the leader and the sync byte before its data, as the tape did", () => {
    // Without them the file is only readable here: every other emulator, and
    // a real machine fed from it, waits for a sync byte that never comes.
    expect(recorded(new Uint8Array([0x42]))).toEqual(casFile(0x42));
    expect(recorded(new Uint8Array([0x00, 0xff, 0xa5, 0x55, 0xaa]))).toEqual(casFile(0x00, 0xff, 0xa5, 0x55, 0xaa));
  });

  it("comes back byte for byte when it is loaded and recorded again", () => {
    const payload = Array.from({ length: 256 }, (_, i) => i);

    expect(recorded(casFile(...payload))).toEqual(casFile(...payload));
  });

  it("is empty when no sync byte was recorded, not a leader with nothing after it", () => {
    expect(transitionsToCasFile([], CLOCK_HZ, BAUD_RATE)).toHaveLength(0);
    expect(transitionsToCasFile([{ tState: 0, level: true }, { tState: 1000, level: false }], CLOCK_HZ, BAUD_RATE)).toHaveLength(0);
  });
});

describe("a .cas file that brings its own leader", () => {
  const bitsOf = (bytes: Uint8Array) => bytes.reduce((count, byte) => count + 8 + [...byte.toString(2)].filter((bit) => bit === "1").length, 0) * 2;

  it("is played as it is: its leader is the leader", () => {
    // A zero bit is two transitions and a one bit four. With a second leader
    // in front, the ROM syncs on the first sync byte and reads the file's own
    // leader as the program.
    const file = casFile(0x55, 0x41, 0x42);

    expect(casToTransitions(file, CLOCK_HZ, BAUD_RATE)).toHaveLength(bitsOf(file));
  });

  it("is given one when it has none, which is how recordings were saved before", () => {
    const bare = new Uint8Array([0x55, 0x41, 0x42]);
    const leaderAndSync = new Uint8Array([...new Array<number>(256).fill(0x00), 0xa5]);

    expect(casToTransitions(bare, CLOCK_HZ, BAUD_RATE)).toHaveLength(bitsOf(leaderAndSync) + bitsOf(bare));
  });
});
