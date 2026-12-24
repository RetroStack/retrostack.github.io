/**
 * What a TZX and a UEF say about how the tape is to be played, beyond the
 * bytes on it: TZX's loops, and UEF's framing and data encoding chunks.
 *
 * Both readers stepped over these. A looped block played once; a UEF's parity
 * was never sent, because the chunk gives it as the letter N, E or O and the
 * reader looked for 0, 1 and 2; and a block the reader cannot read was left
 * out of the tape without a word.
 *
 * TZX as the v1.20 specification has it; UEF as the 0.10 draft does. The
 * images are built from those, a field at a time.
 */
import { tzxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tzx";
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

const u16 = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const u24 = (value: number) => [...u16(value), (value >> 16) & 0xff];
const u32 = (value: number) => [...u16(value), ...u16(value >>> 16)];

/** The time between each transition and the one before it; the first from the start of the tape. */
const pulses = (transitions: Transition[]) => transitions.map((t, i) => t.tState - (i === 0 ? 0 : transitions[i - 1]!.tState));

describe("TZX", () => {
  /** The format's own clock, so a pulse is as long as the file says. */
  const CLOCK = 3_500_000;
  const tzx = (...blocks: number[][]) => Uint8Array.from([...new TextEncoder().encode("ZXTape!"), 0x1a, 1, 20, ...blocks.flat()]);
  const play = (...blocks: number[][]) => pulses(tzxFormat.toTransitions(tzx(...blocks), CLOCK));

  /** ID 12, a pure tone: `count` pulses of `length` T-states. */
  const tone = (length: number, count: number) => [0x12, ...u16(length), ...u16(count)];
  const loopStart = (repetitions: number) => [0x24, ...u16(repetitions)];
  const LOOP_END = [0x25];

  describe("a loop", () => {
    it("plays the blocks between its start and its end as many times as it says", () => {
      // It was stepped over: the blocks played once.
      expect(play(loopStart(3), tone(1000, 2), LOOP_END)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
    });

    it("repeats a group of blocks in order, and goes on with what follows", () => {
      expect(play(tone(500, 1), loopStart(2), tone(1000, 1), tone(2000, 1), LOOP_END, tone(700, 1))).toEqual([500, 1000, 2000, 1000, 2000, 700]);
    });

    it("plays once what is asked for once, or no times", () => {
      expect(play(loopStart(1), tone(1000, 2), LOOP_END)).toEqual([1000, 1000]);
      expect(play(loopStart(0), tone(1000, 2), LOOP_END)).toEqual([1000, 1000]);
    });

    it("ignores an end that no start goes with", () => {
      expect(play(tone(1000, 1), LOOP_END, tone(2000, 1))).toEqual([1000, 2000]);
    });

    it("is stopped by the tape's length like anything else, however many times it asks for", () => {
      // Four bytes for the loop and five for the tone: 65,535 times 65,535 pulses of 65,535 T-states.
      expect(() => play(loopStart(0xffff), tone(0xffff, 0xffff), LOOP_END)).toThrow();
    });
  });

  describe("a set signal level block", () => {
    // ID 2B: "sets the current signal level to the specified value". The
    // level was noted and no edge was written, so the next pulse's edge went
    // to the level the line already had: that pulse was gone, and what
    // followed played upside down.
    const setLevel = (high: boolean) => [0x2b, ...u32(1), high ? 1 : 0];
    const edges = (...blocks: number[][]) => tzxFormat.toTransitions(tzx(...blocks), CLOCK).map((t) => `${t.tState}${t.level ? "↑" : "↓"}`);

    it("moves the line at once when it is at the other level", () => {
      // Two pulses leave the line low. Set high, it rises there and the next pulse ends in a fall.
      expect(edges(tone(1000, 2), setLevel(true), tone(500, 2))).toEqual(["1000↑", "2000↓", "2000↑", "2500↓", "3000↑"]);
    });

    it("moves nothing when the line is already there", () => {
      expect(edges(tone(1000, 2), setLevel(false), tone(500, 2))).toEqual(["1000↑", "2000↓", "2500↑", "3000↓"]);
    });

    it("sets the level a tape begins at", () => {
      expect(edges(setLevel(true), tone(500, 2))).toEqual(["0↑", "500↓", "1000↑"]);
    });
  });

  describe("a block of an older version that says its length its own way", () => {
    // Any block the reader does not know was stepped over by four bytes of
    // length after its ID, which is the rule for blocks added since 1.10.
    // These two are older and have none: the reader took their first bytes
    // for a length and lost the rest of the tape.
    it("steps over an emulation info block, which is eight bytes", () => {
      expect(play(tone(1000, 2), [0x34, 0x01, 0x00, 0x00, 0x32, 0x00, 0, 0, 0], tone(500, 2))).toEqual([1000, 1000, 500, 500]);
    });

    it("steps over a snapshot block, which has a type and three bytes of length", () => {
      expect(play(tone(1000, 2), [0x40, 0x00, ...u24(5), 1, 2, 3, 4, 5], tone(500, 2))).toEqual([1000, 1000, 500, 500]);
    });
  });

  describe("a block it cannot read", () => {
    it("is said, not left out of the tape: a generalized data block", () => {
      // ID 19. Its first four bytes are its length, so it was skipped, whole and unmentioned.
      const generalized = [0x19, ...u32(6), ...u16(0), ...u32(0)];

      expect(() => play(tone(1000, 2), generalized, tone(1000, 2))).toThrow("TZX block 19 (generalized data) is not read yet, so this tape cannot be played.");
    });

    it("is said, not left out of the tape: a CSW recording packed with Z-RLE", () => {
      // ID 18 with compression type 2. Only type 1, plain RLE, is read.
      const zrle = [0x18, ...u32(10 + 2), ...u16(0), ...u24(44100), 0x02, ...u32(2), 0x78, 0x9c];

      expect(() => play(zrle)).toThrow("TZX block 18 (CSW recording) is packed with Z-RLE, which is not read yet, so this tape cannot be played.");
    });

    it("still reads a CSW recording that is plain RLE", () => {
      // Pulses of 10 and 20 samples at 35,000 samples a second: 100 T-states a sample.
      const rle = [0x18, ...u32(10 + 2), ...u16(0), ...u24(35000), 0x01, ...u32(2), 10, 20];

      expect(play(rle)).toEqual([1000, 2000]);
    });

    it("refuses a CSW recording with a sample rate of nothing, which made every pulse endless", () => {
      const noRate = [0x18, ...u32(10 + 2), ...u16(0), ...u24(0), 0x01, ...u32(2), 10, 20];

      expect(() => play(noRate)).toThrow("TZX block 18 (CSW recording) gives a sample rate of 0.");
    });
  });
});

describe("UEF", () => {
  /** A clock the tones divide evenly: half a cycle of 1200 Hz is 1000, of 2400 Hz 500. */
  const CLOCK = 2_400_000;
  const uef = (...chunks: number[][]) => Uint8Array.from([...new TextEncoder().encode("UEF File!"), 0x00, 10, 0, ...chunks.flat()]);
  const chunk = (id: number, ...body: number[]) => [...u16(id), ...u32(body.length), ...body];
  const play = (...chunks: number[][]) => pulses(uefFormat.toTransitions(uef(...chunks), CLOCK));

  /**
   * The bits on the tape, read back from its pulses as the encoding lays them
   * down: a 0 is `scale` cycles at the base frequency, a 1 twice as many at
   * twice the frequency. Anything else is shown as its pulse lengths.
   */
  function bits(played: number[], scale = 1): string {
    let out = "";
    for (let at = 0; at < played.length; ) {
      const long = played.slice(at, at + 2 * scale);
      const short = played.slice(at, at + 4 * scale);
      if (long.length === 2 * scale && long.every((pulse) => pulse === 1000)) {
        out += "0";
        at += 2 * scale;
      } else if (short.length === 4 * scale && short.every((pulse) => pulse === 500)) {
        out += "1";
        at += 4 * scale;
      } else {
        out += `[${played.slice(at).join(",")}]`;
        break;
      }
    }
    return out;
  }

  /** Chunk 0104: data bits, the parity letter, the stop bit count, then a packet a byte. */
  const defined = (dataBits: number, parity: string | number, stop: number, ...bytes: number[]) =>
    chunk(0x0104, dataBits, typeof parity === "string" ? parity.charCodeAt(0) : parity, stop & 0xff, ...bytes);

  describe("an explicit tape data block", () => {
    // Chunk 0102: "there are no implicit start/stop bits", "the least
    // significant bit of any byte is the first bit on the tape", and "only
    // the first (chunk length * 8) - (value of first byte) bits are used"
    // (the UEF specification, fetched). The chunk was stepped over, and the
    // tape played without what it held.
    it("sends its bits as they are, with nothing round a byte", () => {
      // Two data bytes after the count: sixteen bits, so the count is 8 of the chunk's 24.
      expect(bits(play(chunk(0x0102, 8, 0x01, 0xf0)))).toBe("10000000" + "00001111");
    });

    it("leaves off the bits its first byte says are not used", () => {
      // Twelve of the sixteen: the count is 24 - 12.
      expect(bits(play(chunk(0x0102, 12, 0x01, 0xf0)))).toBe("10000000" + "0000");
    });

    it("sends no more than it holds, whatever its first byte says", () => {
      expect(bits(play(chunk(0x0102, 0, 0x01)))).toBe("10000000");
    });

    it("is sent at 300 baud after a change to it, as the other blocks are", () => {
      expect(bits(play(chunk(0x0117, ...u16(300)), chunk(0x0102, 8 + 6, 0x01)), 4)).toBe("10");
    });
  });

  describe("a block of security cycles", () => {
    // Chunk 0114: a 24-bit count of cycles, two letters, and the cycles
    // eight to a byte, "the most significant bit represents the first cycle
    // on the tape"; "slow cycles (at the base frequency) are denoted by 0
    // bits", fast ones by 1. A 'P' for the first letter has the first cycle
    // "replaced by a single high pulse", and for the second the last by a
    // low one. Stepped over as well.
    const cyclesOf = (count: number, first: string, last: string, ...packed: number[]) =>
      play(chunk(0x0114, ...u24(count), first.charCodeAt(0), last.charCodeAt(0), ...packed));

    it("sends each cycle slow or fast, the first of a byte from its highest bit", () => {
      // 1011 0000, and five of them: fast, slow, fast, fast, slow.
      expect(cyclesOf(5, "W", "W", 0xb0)).toEqual([500, 500, 1000, 1000, 500, 500, 500, 500, 1000, 1000]);
    });

    it("sends half of its first cycle, or of its last, where the letter is P", () => {
      expect(cyclesOf(3, "P", "W", 0xa0)).toEqual([500, 1000, 1000, 500, 500]);
      expect(cyclesOf(3, "W", "P", 0xa0)).toEqual([500, 500, 1000, 1000, 500]);
    });

    it("sends no more cycles than it holds, whatever its count says", () => {
      expect(cyclesOf(0xffffff, "W", "W", 0xff)).toHaveLength(16);
    });
  });

  describe("a defined format data block", () => {
    it("sends the parity bit the chunk asks for by letter", () => {
      // 01H has one bit set. Start, eight data bits low bit first, parity, stop.
      expect(bits(play(defined(8, "E", 1, 0x01)))).toBe("0" + "10000000" + "1" + "1");
      expect(bits(play(defined(8, "O", 1, 0x01)))).toBe("0" + "10000000" + "0" + "1");
      expect(bits(play(defined(8, "N", 1, 0x01)))).toBe("0" + "10000000" + "1");
    });

    it("makes the parity of the bits it sends even, or odd", () => {
      expect(bits(play(defined(8, "E", 1, 0x03)))).toBe("0" + "11000000" + "0" + "1");
      expect(bits(play(defined(8, "O", 1, 0x03)))).toBe("0" + "11000000" + "1" + "1");
    });

    it("still takes the numbers the reader used to look for", () => {
      expect(bits(play(defined(8, 2, 1, 0x01)))).toBe("0" + "10000000" + "1" + "1");
      expect(bits(play(defined(8, 1, 1, 0x01)))).toBe("0" + "10000000" + "0" + "1");
    });

    it("sends as many data bits as the chunk says, and their parity alone", () => {
      // Seven bits of C1H are 41H: two set. The eighth is not sent, and not counted.
      expect(bits(play(defined(7, "E", 1, 0xc1)))).toBe("0" + "1000001" + "0" + "1");
      expect(bits(play(defined(7, "N", 2, 0x7f)))).toBe("0" + "1111111" + "11");
    });

    it("adds the extra short wave a negative stop bit count asks for", () => {
      // -1: one stop bit, then a single wave at twice the base frequency.
      expect(play(defined(8, "N", -1, 0xff))).toEqual([1000, 1000, ...new Array<number>(8 * 4).fill(500), 500, 500, 500, 500, 500, 500]);
      expect(bits(play(defined(8, "N", -2, 0x00))).startsWith("0" + "00000000" + "11")).toBe(true);
    });

    it("sends every packet of the chunk", () => {
      expect(bits(play(defined(8, "N", 1, 0x00, 0xff)))).toBe("0" + "00000000" + "1" + "0" + "11111111" + "1");
    });
  });

  describe("a change of data encoding format", () => {
    const format = (baud: number) => chunk(0x0117, ...u16(baud));
    /** Chunk 0100: bytes with the usual start and stop bit. */
    const data = (...bytes: number[]) => chunk(0x0100, ...bytes);

    it("sends each bit four times as long at 300 baud", () => {
      // The chunk was read as a switch between two modulations and ignored.
      const played = play(format(300), data(0x01));

      expect(bits(played, 4)).toBe("0" + "10000000" + "1");
      expect(played.reduce((sum, pulse) => sum + pulse, 0)).toBe(10 * 4 * 2000);
    });

    it("goes back to one cycle a bit at 1200 baud, and applies to defined blocks too", () => {
      expect(bits(play(format(300), format(1200), data(0x01)))).toBe("0" + "10000000" + "1");
      expect(bits(play(format(300), defined(8, "E", 1, 0x01)), 4)).toBe("0" + "10000000" + "1" + "1");
    });

    it("leaves the format as it was for a value the format does not define", () => {
      expect(bits(play(format(600), data(0x01)))).toBe("0" + "10000000" + "1");
    });
  });
});
