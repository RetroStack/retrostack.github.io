/**
 * DMK/DSK disk image format — raw track-level TRS-80 floppy format.
 *
 * Header (16 bytes):
 *   Byte 0:   write-protect (0x00=writable, 0xFF=protected)
 *   Byte 1:   number of tracks
 *   Bytes 2-3: track length (little-endian, includes 128-byte IDAM table)
 *   Byte 4:   flags (bit 7: single-sided)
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
 *   Followed by gap bytes, then DAM (0xFB/0xF8), then sector data.
 */
import type { DiskImage } from "@/tools/ide/lib/core/emulator/disk/types";

const DMK_HEADER_SIZE = 16;
interface ParsedSector {
  track: number;
  sector: number;
  size: number;
  dataOffset: number; // absolute offset into file data
}

export class DMKDiskImage implements DiskImage {
  private data: Uint8Array;
  private sectorIndex = new Map<string, ParsedSector>();
  readonly tracks: number;
  readonly sectorsPerTrack: number;
  private trackLength: number;
  private sides: number;

  constructor(data: Uint8Array) {
    this.data = new Uint8Array(data);

    // Parse header
    this.tracks = data[1];
    this.trackLength = data[2] | (data[3] << 8);
    // DMK option flags: bit 4 (0x10) = single-sided, bit 6 (0x40) = single density,
    // bit 7 (0x80) = ignore density. This tested 0x80, so every single-sided image was
    // read as double-sided — which doubles the per-track stride and makes every track
    // after track 0 read from the wrong offset.
    this.sides = (data[4] & 0x10) ? 1 : 2;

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
          if (idamOffset + 7 > data.length) continue;

          // Read IDAM: FE C H R N CRC CRC
          if (data[idamOffset] !== 0xfe) continue;
          const C = data[idamOffset + 1]; // track
          const H = data[idamOffset + 2]; // head/side
          const R = data[idamOffset + 3]; // sector number
          const N = data[idamOffset + 4]; // size code
          const sectorSize = 128 << N;

          // Only index side 0 for Model 1
          if (H !== 0 && side !== 0) continue;

          // Find DAM byte after the ID field + CRC
          // Scan forward from IDAM + 7 bytes, looking for 0xFB or 0xF8
          let damPos = idamOffset + 7;
          const scanLimit = Math.min(damPos + 80, trackOffset + this.trackLength);
          while (damPos < scanLimit) {
            if (data[damPos] === 0xfb || data[damPos] === 0xf8 ||
                data[damPos] === 0xfa || data[damPos] === 0xf9) {
              break;
            }
            damPos++;
          }
          if (damPos >= scanLimit) continue;

          const dataStart = damPos + 1;
          if (dataStart + sectorSize > data.length) continue;

          const key = `${C}:${R}`;
          if (!this.sectorIndex.has(key)) {
            this.sectorIndex.set(key, {
              track: C,
              sector: R,
              size: sectorSize,
              dataOffset: dataStart,
            });
          }
          if (R > maxSector) maxSector = R;
        }
      }
    }

    this.sectorsPerTrack = maxSector + 1;
  }

  readSector(track: number, sector: number): Uint8Array | null {
    const entry = this.sectorIndex.get(`${track}:${sector}`);
    if (!entry || entry.dataOffset + entry.size > this.data.length) return null;
    const raw = this.data.subarray(entry.dataOffset, entry.dataOffset + entry.size);
    if (raw.length >= 256) return raw.subarray(0, 256);
    const padded = new Uint8Array(256);
    padded.set(raw);
    return padded;
  }

  writeSector(track: number, sector: number, sectorData: Uint8Array): boolean {
    const entry = this.sectorIndex.get(`${track}:${sector}`);
    if (!entry || entry.dataOffset + entry.size > this.data.length) return false;
    const writeLen = Math.min(sectorData.length, entry.size);
    this.data.set(sectorData.subarray(0, writeLen), entry.dataOffset);
    return true;
  }

  toBytes(): Uint8Array {
    return new Uint8Array(this.data);
  }
}
