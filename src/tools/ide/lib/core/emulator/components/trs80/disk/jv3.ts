/**
 * JV3 disk image format — flexible TRS-80 floppy format.
 *
 * Header: up to 2901 sector entries (3 bytes each), plus 1 write-protect byte:
 * FFH for a disk that can be written, 00H for a protected one.
 * Each entry: [track, sector, flags]
 *   - Free entry: track=0xFF, sector=0xFF, flags=0xFC
 *   - Flags bits 1-0: sector size. The mapping differs between used and free entries:
 *       used: 0=256, 1=128, 2=1024, 3=512
 *       free: 0=512, 1=1024, 2=128, 3=256
 *   - Flags bit 4: side (0=side 0, 1=side 1)
 *   - Flags bits 6-5: DAM code
 *   - Flags bit 7: density (0=single, 1=double)
 *
 * Sector data follows the header, in entry order.
 */
import type { DiskImage, StoredSector } from "@/tools/ide/lib/core/emulator/disk/types";

const JV3_HEADER_ENTRIES = 2901;
const JV3_HEADER_SIZE = JV3_HEADER_ENTRIES * 3 + 1; // 8704 bytes

/**
 * JV3 size codes are NOT in ascending order, and the mapping is different for used and
 * free entries. Both tables previously read [128, 256, 512, 1024], so every sector that
 * was not 256 bytes was read at the wrong length — and because each entry's length also
 * advances the running data offset, one wrong sector shifted every sector after it.
 */
const SECTOR_SIZES_USED = [256, 128, 1024, 512];
const SECTOR_SIZES_FREE = [512, 1024, 128, 256];

interface SectorEntry {
  track: number;
  sector: number;
  size: number;
  offset: number; // byte offset into data (after header)
}

export class JV3DiskImage implements DiskImage {
  private data: Uint8Array;
  private sectorIndex = new Map<string, SectorEntry>();
  private stored: StoredSector[] = [];
  readonly tracks: number;
  readonly sectorsPerTrack: number;
  readonly writeProtected: boolean;

  constructor(data: Uint8Array) {
    this.data = new Uint8Array(data);
    this.writeProtected = data[JV3_HEADER_SIZE - 1] === 0x00;

    let maxTrack = 0;
    let maxSector = 0;
    let dataOffset = JV3_HEADER_SIZE;

    // Parse the header table
    for (let i = 0; i < JV3_HEADER_ENTRIES; i++) {
      const base = i * 3;
      const track = data[base];
      const sector = data[base + 1];
      const flags = data[base + 2];

      // Free entry marker
      if (track === 0xff && sector === 0xff && (flags & 0xfc) === 0xfc) {
        // Free entries still consume space based on their size code — using the free
        // table, which is the reverse of the used one.
        const size = SECTOR_SIZES_FREE[flags & 0x03];
        dataOffset += size;
        continue;
      }

      const size = SECTOR_SIZES_USED[flags & 0x03];
      const side = (flags >> 4) & 1;
      // Bit 7 is density; bits 6-5 the data mark, 00 for the normal FBH.
      this.stored.push({ track, side, sector, size, doubleDensity: (flags & 0x80) !== 0, specialMark: (flags & 0x60) !== 0 });

      // Each side's sectors under that side. Only side 0's were kept, so a
      // controller with side 1 selected was given side 0's.
      const key = `${side}:${track}:${sector}`;
      if (!this.sectorIndex.has(key)) {
        this.sectorIndex.set(key, { track, sector, size, offset: dataOffset });
      }
      // The size of the disk is still side 0's, which is what a converter lays out.
      if (side === 0) {
        if (track > maxTrack) maxTrack = track;
        if (sector > maxSector) maxSector = sector;
      }

      dataOffset += size;
    }

    this.tracks = maxTrack + 1;
    this.sectorsPerTrack = maxSector + 1;
  }

  readSector(track: number, sector: number, side = 0): Uint8Array | null {
    const entry = this.sectorIndex.get(`${side}:${track}:${sector}`);
    if (!entry || entry.offset + entry.size > this.data.length) return null;
    // Always return 256 bytes (pad or truncate to match WD1771 expectations)
    const raw = this.data.subarray(entry.offset, entry.offset + entry.size);
    if (raw.length >= 256) return raw.subarray(0, 256);
    const padded = new Uint8Array(256);
    padded.set(raw);
    return padded;
  }

  writeSector(track: number, sector: number, sectorData: Uint8Array, side = 0): boolean {
    const entry = this.sectorIndex.get(`${side}:${track}:${sector}`);
    if (!entry || entry.offset + entry.size > this.data.length) return false;
    const writeLen = Math.min(sectorData.length, entry.size);
    this.data.set(sectorData.subarray(0, writeLen), entry.offset);
    return true;
  }

  toBytes(): Uint8Array {
    return new Uint8Array(this.data);
  }

  sectors(): StoredSector[] {
    return this.stored;
  }
}
