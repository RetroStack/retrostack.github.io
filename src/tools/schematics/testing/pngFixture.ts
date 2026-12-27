/**
 * A PNG's bytes for tests: its signature and header, the chunks asked for, a
 * stand-in for its picture, and its end. The checksums are zero: nothing
 * here reads them, and no test draws the picture.
 */

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const be32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
const chunk = (type: string, data: number[]) => [...be32(data.length), ...[...type].map((letter) => letter.charCodeAt(0)), ...data, 0, 0, 0, 0];

export interface PngFixture {
  width: number;
  height: number;
  /** Pixels per metre, as a pHYs chunk gives them; none when absent. */
  pixelsPerMetre?: number;
  /** The pHYs chunk's unit: 1 is the metre, 0 is no unit (an aspect ratio only). Defaults to 1. */
  unit?: number;
  /** Chunks between the header and the pHYs chunk: a type and how many bytes of data. */
  before?: [type: string, length: number][];
}

export function pngBytes({ width, height, pixelsPerMetre, unit = 1, before = [] }: PngFixture): Uint8Array {
  return new Uint8Array([
    ...SIGNATURE,
    ...chunk("IHDR", [...be32(width), ...be32(height), 8, 6, 0, 0, 0]),
    ...before.flatMap(([type, length]) => chunk(type, new Array<number>(length).fill(7))),
    ...(pixelsPerMetre === undefined ? [] : chunk("pHYs", [...be32(pixelsPerMetre), ...be32(pixelsPerMetre), unit])),
    ...chunk("IDAT", [1, 2, 3, 4, 5]),
    ...chunk("IEND", []),
  ]);
}

/** The same, as the base64 a schematic file carries. */
export const pngBase64 = (fixture: PngFixture): string => Buffer.from(pngBytes(fixture)).toString("base64");
