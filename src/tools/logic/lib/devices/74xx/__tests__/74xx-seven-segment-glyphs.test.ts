/**
 * The glyphs of the BCD-to-seven-segment decoders.
 *
 * Two families share one function table but for two characters. TI's sheet
 * for the '246 to '249 says it outright: the '46A, '47A, '48, '49 and the
 * 'LS47 to 'LS49 compose the 6 and the 9 without tails, the '246 to '249 and
 * the 'LS247 to 'LS249 with them, and every other character, the patterns
 * for inputs above nine included, is identical.
 *
 * The models disagreed within one family: the 46 and the 47, which differ
 * in output voltage alone, lit different segments for 10 to 13, and the 46,
 * 47 and 48 drew the tails that are what the 246 to 248 exist for.
 *
 * The tables here are the function tables as printed: National's for the
 * 'LS47, 'LS48 and 'LS49 (LS/S/TTL Logic Databook, 1989) and TI's for the
 * '246 to '249 and 'LS247 to 'LS249, which agree on all but the tails.
 */
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import type { DeviceContext, SignalValue } from "@/tools/logic/lib/types";

const ALL: Record<string, DeviceDefinition> = IC_74XX_DEVICES;
const SEGMENTS = ["a", "b", "c", "d", "e", "f", "g"];

/** The segments lit for the inputs 0 to 15. */
const WITHOUT_TAILS = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "cdefg", "abc", "abcdefg", "abcfg", "deg", "cdg", "bfg", "adfg", "defg", ""];
const WITH_TAILS = WITHOUT_TAILS.map((glyph, code) => (code === 6 ? "acdefg" : code === 9 ? "abcdfg" : glyph));

/** What a lit segment's output is: LOW on the active-low parts, HIGH or released on the others. */
const PARTS: Array<[type: string, glyphs: string[], lit: SignalValue]> = [
  ["74LS46", WITHOUT_TAILS, false],
  ["74LS47", WITHOUT_TAILS, false],
  ["74LS48", WITHOUT_TAILS, true],
  // Open collector and active-high: a lit segment is released, for a pull-up to raise
  ["74LS49", WITHOUT_TAILS, null],
  ["74LS247", WITH_TAILS, false],
  ["74LS248", WITH_TAILS, true],
];

function litSegments(type: string, code: number, lit: SignalValue): string {
  const definition = ALL[type]!;
  const input = new Map<string, SignalValue>();
  for (const [name, pin] of Object.entries(definition.getLayout(new Map()).pins)) if (pin.direction !== "output") input.set(name, true);
  for (const [bit, name] of ["A", "B", "C", "D"].entries()) input.set(name, (code & (1 << bit)) !== 0);
  const context = { input, output: new Map(), state: new Map(), config: new Map(), pinConfig: new Map() } as unknown as DeviceContext;
  const output: Record<string, SignalValue> = Object.assign({}, ...(definition.compute(context) ?? []).map((result) => result.output));
  return SEGMENTS.filter((segment) => output[segment] === lit).join("");
}

describe.each(PARTS)("%s", (type, glyphs, lit) => {
  it("lights the segments of its function table for every input", () => {
    const shown = glyphs.map((_, code) => litSegments(type, code, lit));

    expect(shown).toEqual(glyphs);
  });
});

describe("the two families", () => {
  it("differ in the 6 and the 9, and in nothing else", () => {
    const differing = WITHOUT_TAILS.flatMap((glyph, code) => (glyph === WITH_TAILS[code] ? [] : [code]));

    expect(differing).toEqual([6, 9]);
    for (const code of differing) {
      expect(litSegments("74LS47", code, false)).not.toBe(litSegments("74LS247", code, false));
      expect(litSegments("74LS48", code, true)).not.toBe(litSegments("74LS248", code, true));
    }
  });
});
