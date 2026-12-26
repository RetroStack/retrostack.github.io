/**
 * JV1 disk image format — the simplest TRS-80 floppy format.
 *
 * Layout: raw sequential sector data, no headers.
 *   - 256 bytes per sector
 *   - 10 sectors per track (numbered 0-9)
 *   - Single-sided
 *   - Typical sizes: 89,600 bytes (35 tracks) or 204,800 bytes (80 tracks)
 *
 * Sector offset = (track * 10 + sector) * 256
 */
import type { DiskImage, StoredSector, WrittenSector, WrittenTrack } from "@/tools/ide/lib/core/emulator/disk/types";
import { trackBytesOf, trackOf } from "@/tools/ide/lib/core/emulator/disk/track-format";

export class JV1DiskImage implements DiskImage {
  private data: Uint8Array;
  readonly tracks: number;
  readonly sectorsPerTrack = 10;
  readonly bytesPerSector = 256;
  /** The format has no header to say so in. */
  readonly writeProtected = false;

  constructor(data: Uint8Array) {
    this.data = new Uint8Array(data);
    this.tracks = Math.floor(data.length / (this.sectorsPerTrack * this.bytesPerSector));
  }

  readSector(track: number, sector: number, side = 0): Uint8Array | null {
    if (side !== 0 || track >= this.tracks || sector >= this.sectorsPerTrack) return null;
    const offset = (track * this.sectorsPerTrack + sector) * this.bytesPerSector;
    return this.data.subarray(offset, offset + this.bytesPerSector);
  }

  writeSector(track: number, sector: number, sectorData: Uint8Array, side = 0): boolean {
    if (side !== 0 || track >= this.tracks || sector >= this.sectorsPerTrack) return false;
    const offset = (track * this.sectorsPerTrack + sector) * this.bytesPerSector;
    this.data.set(sectorData.subarray(0, this.bytesPerSector), offset);
    return true;
  }

  /**
   * The format is its layout: ten single-density sectors of 256 bytes,
   * numbered 0 to 9, on one side, for as many tracks as the file is long.
   * A track laid out that way takes the data it was given; any other has
   * nowhere to be kept.
   */
  formatTrack(track: number, side: number, written: WrittenTrack): boolean {
    const numbers = written.sectors.map((sector) => sector.sector).sort((a, b) => a - b);
    const fits =
      side === 0 &&
      track < this.tracks &&
      !written.doubleDensity &&
      numbers.length === this.sectorsPerTrack &&
      numbers.every((number, index) => number === index) &&
      written.sectors.every((sector) => sector.track === track && sector.size === this.bytesPerSector);
    if (!fits) return false;
    for (const sector of written.sectors) this.writeSector(track, sector.sector, sector.data);
    return true;
  }

  /**
   * Its ten sectors as they would lie on a single-density track. Track 17 is
   * TRSDOS's directory, which a Model I marks with FAH: the format has no
   * flag for it, and is defined to mean it.
   */
  readTrack(track: number, side: number, doubleDensity: boolean): Uint8Array {
    const sectors: WrittenSector[] = [];
    if (!doubleDensity && side === 0 && track < this.tracks) {
      for (let sector = 0; sector < this.sectorsPerTrack; sector++) {
        sectors.push({ track, head: 0, sector, sizeCode: 1, size: this.bytesPerSector, mark: track === 17 ? 0xfa : 0xfb, data: this.readSector(track, sector)! });
      }
    }
    return trackOf(sectors, doubleDensity, trackBytesOf(doubleDensity));
  }

  toBytes(): Uint8Array {
    return new Uint8Array(this.data);
  }

  /** Ten plain sectors a track: the format has nowhere to say anything else. */
  sectors(): StoredSector[] {
    const sectors: StoredSector[] = [];
    for (let track = 0; track < this.tracks; track++) {
      for (let sector = 0; sector < this.sectorsPerTrack; sector++) {
        sectors.push({ track, side: 0, sector, size: this.bytesPerSector, doubleDensity: false, specialMark: false });
      }
    }
    return sectors;
  }
}
