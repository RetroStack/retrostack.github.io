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

import { crc16 } from "./crc";
import type { WrittenSector, WrittenTrack } from "./types";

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
