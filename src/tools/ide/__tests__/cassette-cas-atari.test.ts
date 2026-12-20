/**
 * An Atari tape image: the chunks of a .CAS file, as the A8CAS project's
 * description of the format has them (a8cas.sourceforge.net/format-cas.html).
 *
 * Every chunk is a four-letter type, a 16-bit length, a 16-bit aux and its
 * data, low byte first, and the file opens with a FUJI chunk that holds a
 * description. The reader took FUJI for a four-byte signature and began at
 * offset 4, in the middle of that chunk's header, so it read the rest of a
 * real file as chunks of the wrong type and length. It also took a record's
 * gap for one byte of tens of milliseconds, an fsk chunk for bytes to frame,
 * and the four turbo chunks for something else entirely.
 *
 * The images here are built from that description, a field at a time.
 */
import { casAtariFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/cas-atari";
import { atariDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/atari-encoding";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

const u16 = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));
const chunk = (type: string, aux: number, data: number[] = []) => [...ascii(type), ...u16(data.length), ...u16(aux), ...data];
const cas = (...chunks: number[][]) => Uint8Array.from(chunks.flat());
const FUJI = chunk("FUJI", 0);

/** The time between each change of level and the one before it; the first from the start of the tape. */
const gaps = (transitions: Transition[]) => transitions.map((t, i) => t.tState - (i === 0 ? 0 : transitions[i - 1]!.tState));

describe("the tones of a standard tape", () => {
  // A clock both tones divide: half a cycle of the 5327 Hz mark is 3995, and of the 3995 Hz space 5327.
  const CLOCK = 2 * 5327 * 3995;
  const MARK = 3995;
  const SPACE = 5327;
  const play = (...chunks: number[][]) => gaps(casAtariFormat.toTransitions(cas(...chunks), CLOCK));

  /** The tape as runs of one tone: which, and for how many whole cycles. */
  function tones(played: number[]): [tone: "mark" | "space", cycles: number][] {
    const runs: [tone: "mark" | "space", cycles: number][] = [];
    for (const half of played) {
      const tone = half === MARK ? "mark" : half === SPACE ? "space" : null;
      if (!tone) throw new Error(`a half cycle of ${half} is neither tone`);
      const last = runs.at(-1);
      if (last && last[0] === tone) last[1] += 0.5;
      else runs.push([tone, 0.5]);
    }
    return runs;
  }
  /** At 600 baud a 1 is nine cycles of mark and a 0 seven of space; `scale` for another rate. */
  const bits = (played: number[], markCycles = 9, spaceCycles = 7) =>
    tones(played).map(([tone, cycles]) => (tone === "mark" ? "1".repeat(cycles / markCycles) : "0".repeat(cycles / spaceCycles))).join("");

  const record = (irg: number, ...bytes: number[]) => chunk("data", irg, bytes);

  it("reads the file from its first byte: FUJI is a chunk, and the next begins after its description", () => {
    // 55H, low bit first, between a start bit of 0 and a stop bit of 1.
    const expected = "0" + "10101010" + "1";

    expect(bits(play(FUJI, record(0, 0x55)))).toBe(expected);
    expect(bits(play(chunk("FUJI", 0, ascii("Side A, recorded 1983")), record(0, 0x55)))).toBe(expected);
  });

  it("gives back the bytes of a record through the Atari decoder", () => {
    const bytes = [0x55, 0x55, 0xfc, 0x00, 0x01, 0x80, 0xff];
    const transitions = casAtariFormat.toTransitions(cas(chunk("FUJI", 0, ascii("demo")), chunk("baud", 600), record(3000, ...bytes)), 1_789_773);

    expect([...atariDecode(transitions, 1_789_773)]).toEqual(bytes);
  });

  it("leaves the mark tone running for the gap a record asks for, in milliseconds", () => {
    // 3000 ms is B8H 0BH. The low byte alone, as tens of milliseconds, was 1840 ms.
    const [[tone, cycles]] = tones(play(FUJI, record(3000, 0x00)));

    expect(tone).toBe("mark");
    expect(Math.abs(cycles / 5327 - 3) < 0.05).toBe(true);
  });

  it("puts no gap before a record that asks for none, where it put a quarter of a second", () => {
    expect(tones(play(FUJI, record(0, 0x00)))[0]).toEqual(["space", 9 * 7]);
  });

  it("sends the records after a baud chunk at its rate, and those before any at 600", () => {
    // At 1200 baud a 1 is four cycles of mark and a 0 three of space.
    expect(bits(play(FUJI, chunk("baud", 1200), record(0, 0x55)), 4, 3)).toBe("0" + "10101010" + "1");
    expect(bits(play(FUJI, record(0, 0x0f)))).toBe("0" + "11110000" + "1");
  });

  it("plays an fsk chunk as the lengths of signal it lists, 0 first, each in tenths of a millisecond", () => {
    // 10 ms of 0, 20 ms of 1, 5 ms of 0. They were framed and sent as six bytes.
    const played = tones(play(FUJI, chunk("fsk ", 0, [...u16(100), ...u16(200), ...u16(50)])));

    expect(played).toEqual([
      ["space", Math.round(0.01 * 3995)],
      ["mark", Math.round(0.02 * 5327)],
      ["space", Math.round(0.005 * 3995)],
    ]);
  });

  it("leaves the mark tone running for an fsk chunk's gap too", () => {
    const played = tones(play(FUJI, chunk("fsk ", 500, [...u16(100)])));

    expect(played.map(([tone]) => tone)).toEqual(["mark", "space"]);
    expect(Math.abs(played[0]![1] / 5327 - 0.5) < 0.01).toBe(true);
  });

  it("still takes a tone chunk for a silence of its aux in milliseconds, though the format has no such chunk", () => {
    const CLOCK_MS = CLOCK / 1000;
    const [first] = play(FUJI, chunk("tone", 250), record(0, 0x00));

    // The silence, and then the first half cycle of the record's start bit.
    expect(first).toBe(Math.round(250 * CLOCK_MS) + SPACE);
  });

  it("steps over a chunk it does not know, and stops at one the file cuts short", () => {
    expect(bits(play(FUJI, chunk("zzzz", 7, [1, 2, 3]), record(0, 0x55)))).toBe("0" + "10101010" + "1");
    expect(play(FUJI, [...ascii("data"), ...u16(200), ...u16(0), 0x55]).length).toBeGreaterThan(0);
  });
});

describe("a turbo tape", () => {
  // 44,100 samples a second and a clock of a hundred times that: a sample is 100.
  const CLOCK = 4_410_000;
  const RATE = 44_100;
  const RISING_FIRST = 0b10;
  const FALLING_FIRST = 0b01;
  const MSB_FIRST = 0b100;
  const settings = (flags: number, rate = RATE) => chunk("pwms", flags, u16(rate));
  const read = (...chunks: number[][]) => casAtariFormat.toTransitions(cas(FUJI, ...chunks), CLOCK);
  const play = (...chunks: number[][]) => gaps(read(...chunks));

  it("plays a pwmc chunk as runs of pulses: each three bytes are a pulse's length and how many", () => {
    // Two pulses of 4 samples, then three of 10. A pulse is two edges, half its length apart.
    expect(play(settings(RISING_FIRST), chunk("pwmc", 0, [4, ...u16(2), 10, ...u16(3)]))).toEqual([200, 200, 200, 200, 500, 500, 500, 500, 500, 500]);
  });

  it("plays a pwmd chunk a pulse a bit, of the two lengths its aux gives", () => {
    // 0 is 4 samples and 1 is 8. A0H, high bit first: 1 0 1 0 0 0 0 0.
    const pulses = play(settings(RISING_FIRST | MSB_FIRST), chunk("pwmd", 4 | (8 << 8), [0xa0]));

    expect(pulses.filter((_, i) => i % 2 === 0)).toEqual([400, 200, 400, 200, 200, 200, 200, 200]);
    expect(pulses.length).toBe(16);
  });

  it("sends a pwmd byte low bit first unless the settings say otherwise", () => {
    const pulses = play(settings(RISING_FIRST), chunk("pwmd", 4 | (8 << 8), [0xa0]));

    expect(pulses.filter((_, i) => i % 2 === 0)).toEqual([200, 200, 200, 200, 200, 400, 200, 400]);
  });

  it("plays a pwml chunk as the lengths of each level it lists", () => {
    expect(play(settings(RISING_FIRST), chunk("pwml", 0, [...u16(10), ...u16(20), ...u16(300)]))).toEqual([1000, 2000, 30000]);
  });

  it("starts with the edge the settings name", () => {
    const pulse = chunk("pwmc", 0, [4, ...u16(1)]);

    expect(read(settings(RISING_FIRST), pulse).map((t) => t.level)).toEqual([true, false]);
    expect(read(settings(FALLING_FIRST), pulse).map((t) => t.level)).toEqual([false, true]);
  });

  it("is silent before a block for as long as its aux says, in milliseconds", () => {
    // 100 ms is 441,000 at this clock; then the first edge half a pulse later.
    expect(play(settings(RISING_FIRST), chunk("pwmc", 100, [4, ...u16(1)]))).toEqual([441_000 + 200, 200]);
    expect(play(settings(RISING_FIRST), chunk("pwml", 100, [...u16(10)]))).toEqual([441_000 + 1000]);
  });

  it("takes pulse lengths at the rate the settings give", () => {
    expect(play(settings(RISING_FIRST, RATE / 2), chunk("pwmc", 0, [4, ...u16(1)]))).toEqual([400, 400]);
  });

  it.each(["pwmc", "pwmd", "pwml"])("refuses a %s chunk that comes before any settings, which has no rate to play it at", (type) => {
    expect(() => read(chunk(type, 0x0804, [4, 1, 0, 0]))).toThrow(`This tape has a ${type} chunk before any pwms chunk, so its pulses have no length.`);
  });
});
