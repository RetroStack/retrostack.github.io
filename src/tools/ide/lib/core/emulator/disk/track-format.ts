/**
 * A track as the controller's Write Track command lays it down.
 *
 * The bytes a program sends are not written as they come. As the FD179X data
 * sheet has it for double density: F5 writes the sync byte A1 and starts the
 * CRC, F6 writes C2, F7 writes the two bytes of the CRC, and every other
 * byte is written as it is. A mark (FE for an ID, F8 to FB for data) is one
 * only after sync bytes. In single density there are no sync bytes: FE and
 * F8 to FB are always marks, and each starts the CRC.
 */

import { crc16, dataCrc, idCrc } from "./crc";
import type { WrittenSector, WrittenTrack } from "./types";

/** Bytes to a track, one turn of a 5.25-inch disk at 300 a minute: single density at 125 kbit/s, double at 250. */
export const TRACK_BYTES_FM = 3125;
export const TRACK_BYTES_MFM = 6250;

/** How long a track is in the density given. */
export const trackBytesOf = (doubleDensity: boolean) => (doubleDensity ? TRACK_BYTES_MFM : TRACK_BYTES_FM);

const isDataMark = (byte: number) => byte >= 0xf8 && byte <= 0xfb;

/**
 * What a track of `trackBytes` holds after Write Track was sent `stream`.
 * Bytes the program did not send are written as zeroes, as the controller
 * does when it is kept waiting; bytes past the track's end are not written.
 */
export function writtenTrack(stream: ArrayLike<number>, doubleDensity: boolean, trackBytes: number): WrittenTrack {
  const raw = new Uint8Array(trackBytes);
  const idMarks: number[] = [];
  const dataMarks: number[] = [];
  let length = 0;
  let crc = 0xffff;
  /** The byte before this one was a sync byte: a mark may follow. Double density only. */
  let synced = false;
  const put = (byte: number) => {
    if (length < trackBytes) raw[length] = byte;
    length++;
  };

  for (let i = 0; i < stream.length && length < trackBytes; i++) {
    const byte = stream[i]! & 0xff;
    if (byte === 0xf7) {
      const check = crc;
      put(check >> 8);
      put(check & 0xff);
      synced = false;
    } else if (doubleDensity && byte === 0xf5) {
      // The first of a run of sync bytes starts the CRC, which then runs over each of them.
      crc = crc16([0xa1], synced ? crc : 0xffff);
      put(0xa1);
      synced = true;
    } else if (doubleDensity && byte === 0xf6) {
      put(0xc2);
      synced = false;
    } else {
      const mark = doubleDensity ? synced : true;
      if (mark && byte === 0xfe) idMarks.push(length);
      else if (mark && isDataMark(byte)) dataMarks.push(length);
      // In single density the mark itself starts the CRC.
      crc = crc16([byte], !doubleDensity && (byte === 0xfe || isDataMark(byte)) ? 0xffff : crc);
      put(byte);
      synced = false;
    }
  }
  const sent = Math.min(length, trackBytes);

  const sectors: WrittenSector[] = [];
  idMarks.forEach((at, n) => {
    // The mark, the ID's four bytes and its CRC; then the first data mark before the next ID.
    const mark = dataMarks.find((candidate) => candidate > at + 6 && candidate < (idMarks[n + 1] ?? trackBytes));
    if (mark === undefined) return;
    const sizeCode = raw[at + 4]!;
    const size = 128 << (sizeCode & 3);
    // A sector is whole when its data and the CRC after it were sent, and are on the track.
    if (mark + 1 + size + 2 > sent) return;
    sectors.push({ track: raw[at + 1]!, head: raw[at + 2]!, sector: raw[at + 3]!, sizeCode, size, mark: raw[mark]!, data: raw.slice(mark + 1, mark + 1 + size) });
  });

  return { doubleDensity, raw, idMarks, sectors };
}

/**
 * A track as these sectors would lie on the disk, which is what Read Track
 * gives of an image that keeps sectors and not tracks. The layout is the one
 * the data sheet gives Write Track for double density (System 34), and the
 * same shape without sync bytes for single; each ID and each sector's data
 * is followed by its CRC. The gap after each sector is as long as the track
 * has room for, and a sector there is no room for is left out.
 *
 * A sector's data is held as it is. Only Write Track reads F5 to FE as
 * anything else.
 */
export function trackOf(sectors: readonly WrittenSector[], doubleDensity: boolean, trackBytes: number): Uint8Array {
  const gap = doubleDensity ? 0x4e : 0xff;
  const raw = new Uint8Array(trackBytes).fill(gap);
  let at = 0;
  const put = (bytes: ArrayLike<number>) => {
    for (let i = 0; i < bytes.length; i++) raw[at++] = bytes[i]!;
  };
  const run = (count: number, byte: number) => put(new Array<number>(count).fill(byte));
  /** What comes before a mark: zeroes, and in double density the three sync bytes the CRC starts at. */
  const sync = doubleDensity ? [...new Array<number>(12).fill(0x00), 0xa1, 0xa1, 0xa1] : new Array<number>(6).fill(0x00);
  const idGap = doubleDensity ? 22 : 11;
  /** A sector's bytes, without the gap after it. */
  const lengthOf = (sector: WrittenSector) => sync.length + 7 + idGap + sync.length + 1 + sector.size + 2;

  // To the first sector: a gap, the index mark, a gap.
  if (doubleDensity) put([...new Array<number>(80).fill(gap), ...new Array<number>(12).fill(0x00), 0xc2, 0xc2, 0xc2, 0xfc, ...new Array<number>(50).fill(gap)]);
  else put([...new Array<number>(40).fill(gap), ...new Array<number>(6).fill(0x00), 0xfc, ...new Array<number>(26).fill(gap)]);

  const room = trackBytes - at - sectors.reduce((total, sector) => total + lengthOf(sector), 0);
  const after = Math.max(2, Math.min(doubleDensity ? 54 : 27, Math.floor(room / Math.max(1, sectors.length))));
  for (const sector of sectors) {
    if (at + lengthOf(sector) > trackBytes) break;
    const id = [sector.track, sector.head, sector.sector, sector.sizeCode];
    const idCheck = idCrc(id, doubleDensity);
    put([...sync, 0xfe, ...id, idCheck >> 8, idCheck & 0xff]);
    run(idGap, gap);
    const check = dataCrc(sector.mark, sector.data, doubleDensity);
    put([...sync, sector.mark]);
    put(sector.data);
    put([check >> 8, check & 0xff]);
    // The gap after the last sector runs to the track's end, which is filled with it already.
    at = Math.min(trackBytes, at + after);
  }
  return raw;
}
