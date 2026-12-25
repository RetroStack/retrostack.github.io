/**
 * How much tape a file may ask for.
 *
 * A tape image is a description of a signal, and some blocks describe far
 * more signal than they take to write: five bytes of TZX are a tone of
 * 65,535 pulses, and four bytes of UEF are a silence of any length. All of
 * it was built on the page's thread with nothing counting.
 */
import { MAX_TAPE_SECONDS, MAX_TAPE_TRANSITIONS } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";
import { cswFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/csw";
import { tzxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tzx";
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";
import { wavFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/wav";
import { detectAndParse } from "@/tools/ide/lib/tape-converter/convert";

const CLOCK = 3_500_000;

/** A TZX file of `blocks` pure tones, each of `pulses` pulses. */
function tzxOfTones(blocks: number, pulses: number): Uint8Array {
  const bytes = new Uint8Array(10 + blocks * 5);
  bytes.set([0x5a, 0x58, 0x54, 0x61, 0x70, 0x65, 0x21, 0x1a, 1, 20]);
  for (let block = 0; block < blocks; block++) {
    const at = 10 + block * 5;
    bytes.set([0x12, 0x00, 0x08, pulses & 0xff, pulses >> 8], at);
  }
  return bytes;
}

/** A UEF file: a short carrier tone, a silence of `gapSeconds`, another tone. */
function uefWithGap(gapSeconds: number): Uint8Array {
  const chunk = (id: number, body: number[]) => [id & 0xff, id >> 8, body.length, 0, 0, 0, ...body];
  const gap = new Uint8Array(4);
  new DataView(gap.buffer).setFloat32(0, gapSeconds, true);
  return new Uint8Array([...[..."UEF File!"].map((c) => c.charCodeAt(0)), 0, 10, 0, ...chunk(0x0110, [20, 0]), ...chunk(0x0116, [...gap]), ...chunk(0x0110, [20, 0])]);
}

describe("a tape that describes more signal than any tape holds", () => {
  it("is refused when its tones add up to more signal changes than the budget, without building them all", () => {
    // 400 tone blocks of 65,535 pulses: 26 million, from a file of 2 KB.
    expect(400 * 65_535).toBeGreaterThan(MAX_TAPE_TRANSITIONS);

    // Stopped at the budget: without one this builds 26 million of them, and
    // a file a thousand times the size, as many again for every block.
    expect(() => tzxFormat.toTransitions(tzxOfTones(400, 65_535), CLOCK)).toThrow(/more than 20,000,000 signal changes/);
  });

  it("is refused when a silence in it lasts longer than a tape runs", () => {
    expect(() => uefFormat.toTransitions(uefWithGap(1e12), CLOCK)).toThrow(/longer than 4 hours/);
    expect(() => uefFormat.toTransitions(uefWithGap(MAX_TAPE_SECONDS + 60), CLOCK)).toThrow(/longer than 4 hours/);
  });

  it("is reported by the converter as the reason the file could not be read", () => {
    const result = detectAndParse(tzxOfTones(400, 65_535), "long.tzx");

    expect(result).toEqual({ error: expect.stringMatching(/Failed to parse .*more than 20,000,000 signal changes/) });
    // The reason, and not the class of the exception that carried it: "…: Error: The tape has…".
    expect((result as { error: string }).error).not.toMatch(/Error:/);
  });

  it("is still read when it is an ordinary tape", () => {
    expect(tzxFormat.toTransitions(tzxOfTones(3, 2000), CLOCK)).toHaveLength(6000);
    // Ten minutes of silence between two tones is a long tape, not an absurd one.
    expect(uefFormat.toTransitions(uefWithGap(600), CLOCK).length).toBeGreaterThan(0);
  });
});

describe("writing a tape out as audio", () => {
  // Two signal changes are enough to describe years of tape, and the writers
  // sized their output from the last one: an allocation of terabytes.
  const years = [
    { tState: 0, level: true },
    { tState: CLOCK * 60 * 60 * 24 * 365, level: false },
  ];

  it("refuses a WAV longer than a tape runs, before making room for it", () => {
    expect(() => wavFormat.fromTransitions!(years, CLOCK)).toThrow(/longer than 4 hours/);
  });

  it("refuses a CSW longer than a tape runs", () => {
    expect(() => cswFormat.fromTransitions!(years, CLOCK)).toThrow(/longer than 4 hours/);
  });

  it("still writes an ordinary tape", () => {
    const short = [
      { tState: 0, level: true },
      { tState: CLOCK, level: false },
    ];

    expect(wavFormat.fromTransitions!(short, CLOCK).length).toBe(44 + 44_100 * 2);
    expect(cswFormat.fromTransitions!(short, CLOCK).length).toBeGreaterThan(0);
  });
});
