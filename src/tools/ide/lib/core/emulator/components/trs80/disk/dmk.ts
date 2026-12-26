/**
 * DMK/DSK disk image format — raw track-level TRS-80 floppy format.
 *
 * Header (16 bytes):
 *   Byte 0:   write-protect (0x00=writable, 0xFF=protected)
 *   Byte 1:   number of tracks
 *   Bytes 2-3: track length (little-endian, includes 128-byte IDAM table)
 *   Byte 4:   options (0x10: single-sided, 0x40: single density throughout,
 *             0x80: ignore density)
 *
 * Each track:
 *   128 bytes: IDAM offset table (up to 64 entries, 2 bytes each LE)
 *     - Bits 13-0: offset to 0xFE IDAM marker within the track
 *     - Bit 15: density (1=double, 0=single)
 *     - Entry 0x0000 = end of table
 *   Followed by raw track data (track_length - 128 bytes)
 *
 * Each IDAM at its offset:
 *   0xFE, C (track), H (head), R (sector), N (size code), CRC1, CRC2
 *   Followed by gap bytes, then DAM (0xFB/0xF8), then sector data and its CRC.
 *
 * A single-density track holds every byte twice, so that it is as long as a
 * double-density one; options 0x40 and 0x80 both say the bytes are there
 * once. (What a byte means is taken from xtrs's trs_disk.c.) Read a byte at
 * a time, a doubled track gave FEH for a track number and data with every
 * byte repeated.
 */
import type { DiskImage, StoredSector, WrittenTrack } from "@/tools/ide/lib/core/emulator/disk/types";
import { dataCrc } from "@/tools/ide/lib/core/emulator/disk/crc";
import { trackBytesOf } from "@/tools/ide/lib/core/emulator/disk/track-format";

const DMK_HEADER_SIZE = 16;
interface ParsedSector {
  track: number;
  sector: number;
  size: number;
  dataOffset: number; // absolute offset into file data
  /** How far apart the sector's bytes are in the file: 2 where the track holds each byte twice. */
  step: 1 | 2;
  /** The data mark before the data, and the density it was written in: what the data's CRC runs over. */
  mark: number;
  doubleDensity: boolean;
}

export class DMKDiskImage implements DiskImage {
  private data: Uint8Array;
  private sectorIndex = new Map<string, ParsedSector>();
  private stored: StoredSector[] = [];
  readonly tracks: number;
  sectorsPerTrack = 0;
  readonly writeProtected: boolean;
  private trackLength: number;
  private sides: number;
  /** The header says single-density bytes are there once: they are held twice otherwise. */
  private bytesOnce: boolean;

  constructor(data: Uint8Array) {
    this.data = new Uint8Array(data);
    this.writeProtected = data[0] === 0xff;

    // Parse header
    this.tracks = data[1];
    this.trackLength = data[2] | (data[3] << 8);
    // DMK option flags: bit 4 (0x10) = single-sided, bit 6 (0x40) = single density,
    // bit 7 (0x80) = ignore density. This tested 0x80, so every single-sided image was
    // read as double-sided — which doubles the per-track stride and makes every track
    // after track 0 read from the wrong offset.
    this.sides = (data[4] & 0x10) ? 1 : 2;
    this.bytesOnce = (data[4] & 0xc0) !== 0;
    this.index();
  }

  /** Read each track's table: which sectors the file holds, and where. */
  private index(): void {
    const data = this.data;
    const bytesOnce = this.bytesOnce;
    this.sectorIndex.clear();
    this.stored = [];

    let maxSector = 0;

    // Parse each track
    for (let side = 0; side < this.sides; side++) {
      for (let t = 0; t < this.tracks; t++) {
        const trackOffset = DMK_HEADER_SIZE + (t * this.sides + side) * this.trackLength;
        if (trackOffset + this.trackLength > data.length) break;

        // Read IDAM offset table
        for (let i = 0; i < 64; i++) {
          const entryOffset = trackOffset + i * 2;
          const entry = data[entryOffset] | (data[entryOffset + 1] << 8);
          if (entry === 0) break; // end of table

          const idamOffset = trackOffset + (entry & 0x3fff);
          const doubleDensity = (entry & 0x8000) !== 0;
          // A single-density track holds each byte twice unless the header
          // says otherwise. One that holds them once without saying so is
          // what this converter used to write, and is told by its mark not
          // being doubled; it is still read.
          const step = doubleDensity || bytesOnce || data[idamOffset + 1] !== 0xfe ? 1 : 2;
          if (idamOffset + 7 * step > data.length) continue;

          // Read IDAM: FE C H R N CRC CRC
          if (data[idamOffset] !== 0xfe) continue;
          const C = data[idamOffset + 1 * step]; // track
          // (The byte between them is H, the head the ID names.)
          const R = data[idamOffset + 3 * step]; // sector number
          const N = data[idamOffset + 4 * step]; // size code
          const sectorSize = 128 << N;

          // Find DAM byte after the ID field + CRC
          // Scan forward from IDAM + 7 bytes, looking for 0xFB or 0xF8
          let damPos = idamOffset + 7 * step;
          const scanLimit = Math.min(damPos + 80 * step, trackOffset + this.trackLength);
          while (damPos < scanLimit) {
            if (data[damPos] === 0xfb || data[damPos] === 0xf8 ||
                data[damPos] === 0xfa || data[damPos] === 0xf9) {
              break;
            }
            damPos += step;
          }
          if (damPos >= scanLimit) continue;

          const dataStart = damPos + step;
          if (dataStart + sectorSize * step > data.length) continue;
          this.stored.push({ track: C, side, sector: R, size: sectorSize, doubleDensity, specialMark: data[damPos] !== 0xfb });

          // Under the side its track is on, which is the one a drive's head
          // is on; what the ID says its head is, is not looked at. A second
          // side whose IDs said head 0 was kept as side 0, where side 0 had
          // no such sector, and no second side was kept as itself.
          const key = `${side}:${C}:${R}`;
          if (!this.sectorIndex.has(key)) {
            this.sectorIndex.set(key, {
              track: C,
              sector: R,
              size: sectorSize,
              dataOffset: dataStart,
              step,
              mark: data[damPos],
              doubleDensity,
            });
          }
          if (side === 0 && R > maxSector) maxSector = R;
        }
      }
    }

    this.sectorsPerTrack = maxSector + 1;
  }

  readSector(track: number, sector: number, side = 0): Uint8Array | null {
    const entry = this.sectorIndex.get(`${side}:${track}:${sector}`);
    if (!entry || entry.dataOffset + entry.size * entry.step > this.data.length) return null;
    // Always 256 bytes, padded or cut to what the controller expects.
    const sectorData = new Uint8Array(256);
    for (let i = 0; i < Math.min(entry.size, 256); i++) sectorData[i] = this.data[entry.dataOffset + i * entry.step];
    return sectorData;
  }

  writeSector(track: number, sector: number, sectorData: Uint8Array, side = 0): boolean {
    const entry = this.sectorIndex.get(`${side}:${track}:${sector}`);
    if (!entry || entry.dataOffset + entry.size * entry.step > this.data.length) return false;
    const writeLen = Math.min(sectorData.length, entry.size);
    for (let i = 0; i < writeLen; i++) this.put(entry, i, sectorData[i]);
    // The CRC after the data is of the data: left as it was, every sector
    // written here read as bad anywhere that checks it.
    if (entry.dataOffset + (entry.size + 2) * entry.step <= this.data.length) {
      const stored = Uint8Array.from({ length: entry.size }, (_, i) => this.data[entry.dataOffset + i * entry.step]);
      const crc = dataCrc(entry.mark, stored, entry.doubleDensity);
      this.put(entry, entry.size, crc >> 8);
      this.put(entry, entry.size + 1, crc & 0xff);
    }
    return true;
  }

  /**
   * The format keeps a track as it was written: the bytes, then found again
   * through a table of where the ID marks are. A single-density track's
   * bytes go in twice each, unless the header says they are there once.
   *
   * False for a track or a side the file does not have, and for a track
   * longer than the file gives each one.
   */
  formatTrack(track: number, side: number, written: WrittenTrack): boolean {
    const step = written.doubleDensity || this.bytesOnce ? 1 : 2;
    if (track >= this.tracks || side >= this.sides || 128 + written.raw.length * step > this.trackLength) return false;
    const start = DMK_HEADER_SIZE + (track * this.sides + side) * this.trackLength;
    if (start + this.trackLength > this.data.length) return false;

    this.data.fill(0, start, start + this.trackLength);
    // Each pointer counts from the table's own start; bit 15 says double density. The table has 64.
    written.idMarks.slice(0, 64).forEach((at, i) => {
      const pointer = (128 + at * step) | (written.doubleDensity ? 0x8000 : 0);
      this.data[start + i * 2] = pointer & 0xff;
      this.data[start + i * 2 + 1] = pointer >> 8;
    });
    written.raw.forEach((byte, i) => {
      for (let copy = 0; copy < step; copy++) this.data[start + 128 + i * step + copy] = byte;
    });
    this.index();
    return true;
  }

  /**
   * The track as the file holds it, each byte once. Its density is its first
   * ID mark's; a track with no ID mark is read in the density asked for. A
   * track or a side the file does not have reads as zeroes.
   */
  readTrack(track: number, side: number, doubleDensity: boolean): Uint8Array {
    const start = DMK_HEADER_SIZE + (track * this.sides + side) * this.trackLength;
    if (track >= this.tracks || side >= this.sides || start + this.trackLength > this.data.length) return new Uint8Array(trackBytesOf(doubleDensity));
    const first = this.data[start] | (this.data[start + 1] << 8);
    const double = first === 0 ? doubleDensity : (first & 0x8000) !== 0;
    // A single-density track holds each byte twice unless the header says once; one that does not is told by its mark.
    const doubled = !double && !this.bytesOnce && (first === 0 || this.data[start + (first & 0x3fff) + 1] === 0xfe);
    const step = doubled ? 2 : 1;
    const length = Math.min(Math.floor((this.trackLength - 128) / step), trackBytesOf(double));
    return Uint8Array.from({ length }, (_, i) => this.data[start + 128 + i * step]!);
  }

  sectors(): StoredSector[] {
    return this.stored;
  }

  /** One byte of a sector's field, as many times over as its track holds each byte. */
  private put(entry: ParsedSector, index: number, value: number): void {
    for (let copy = 0; copy < entry.step; copy++) this.data[entry.dataOffset + index * entry.step + copy] = value;
  }

  toBytes(): Uint8Array {
    return new Uint8Array(this.data);
  }
}
