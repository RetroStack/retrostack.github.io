/**
 * Common interface for all disk image formats.
 */
export interface DiskImage {
  readonly tracks: number;
  readonly sectorsPerTrack: number;
  /** The file says the disk is not to be written. */
  readonly writeProtected: boolean;
  /** A sector of the side given, 0 or 1; null where that side has no such sector. */
  readSector(track: number, sector: number, side?: number): Uint8Array | null;
  /** False where the side given has no such sector: nothing is written. */
  writeSector(track: number, sector: number, data: Uint8Array, side?: number): boolean;
  toBytes(): Uint8Array;
  /**
   * Every sector the file holds. That can be more than `readSector` reaches:
   * the drive reads 256-byte sectors, and does not look at density or at
   * the data mark.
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
