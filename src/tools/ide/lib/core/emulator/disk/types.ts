/**
 * Common interface for all disk image formats.
 */
export interface DiskImage {
  readonly tracks: number;
  readonly sectorsPerTrack: number;
  readSector(track: number, sector: number): Uint8Array | null;
  writeSector(track: number, sector: number, data: Uint8Array): boolean;
  toBytes(): Uint8Array;
  /**
   * Every sector the file holds. That can be more than `readSector` reaches:
   * the drive reads side 0, in 256-byte sectors, and does not look at
   * density or at the data mark.
   */
  sectors(): StoredSector[];
}

/** A sector as an image file holds it. */
export interface StoredSector {
  track: number;
  /** 0 or 1. */
  side: number;
  sector: number;
  /** Bytes of data: 128, 256, 512 or 1024. */
  size: number;
  doubleDensity: boolean;
  /** Its data mark is not the normal FBH: deleted data, or one of the 1771's two others. */
  specialMark: boolean;
}
