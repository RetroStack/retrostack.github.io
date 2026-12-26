/**
 * The bytes a DOS sends the controller's Write Track command to lay a track
 * out, for the tests that hold the controller and the disk images to it.
 *
 * Double density is the IBM System 34 layout as the FD179X data sheet gives
 * it for Write Track: F5 where the controller writes an A1 sync byte, F6 for
 * C2, F7 for the two bytes of a CRC. Single density is the same shape in the
 * 1771's terms: no sync bytes, the marks themselves start the CRC.
 */

export interface FormatOptions {
  /** What each sector's data is filled with: one byte, or one per sector number. */
  fill?: number | ((sector: number) => number);
  /** The head byte of each ID. */
  head?: number;
  /** The length code of each ID: 0 to 3, for 128 to 1024 bytes. */
  sizeCode?: number;
  /** The data mark: FBH unless given. */
  mark?: number;
}

const of = (count: number, byte: number) => new Array<number>(count).fill(byte);
const fillOf = (fill: FormatOptions["fill"], sector: number) => (typeof fill === "function" ? fill(sector) : (fill ?? 0xe5));

/** A single-density track of the sectors given, each with the track number in its ID. */
export function fmFormat(track: number, sectors: readonly number[], options: FormatOptions = {}): number[] {
  const { head = 0, sizeCode = 1, mark = 0xfb } = options;
  const stream = of(14, 0xff);
  for (const sector of sectors) {
    stream.push(...of(6, 0x00), 0xfe, track, head, sector, sizeCode, 0xf7, ...of(11, 0xff));
    stream.push(...of(6, 0x00), mark, ...of(128 << sizeCode, fillOf(options.fill, sector)), 0xf7, ...of(12, 0xff));
  }
  return stream;
}

/** A double-density track of the sectors given. */
export function mfmFormat(track: number, sectors: readonly number[], options: FormatOptions = {}): number[] {
  const { head = 0, sizeCode = 1, mark = 0xfb } = options;
  const stream = [...of(80, 0x4e), ...of(12, 0x00), 0xf6, 0xf6, 0xf6, 0xfc, ...of(50, 0x4e)];
  for (const sector of sectors) {
    stream.push(...of(12, 0x00), 0xf5, 0xf5, 0xf5, 0xfe, track, head, sector, sizeCode, 0xf7, ...of(22, 0x4e));
    stream.push(...of(12, 0x00), 0xf5, 0xf5, 0xf5, mark, ...of(128 << sizeCode, fillOf(options.fill, sector)), 0xf7, ...of(54, 0x4e));
  }
  return stream;
}

/** The bytes one sector takes of a single-density stream, and what comes before the first. */
export const FM_SECTOR_BYTES = 299;
export const FM_LEAD_BYTES = 14;
