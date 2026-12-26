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
  /**
   * Lay a track out afresh, as the controller's Write Track does: the
   * sectors written replace whatever the track on that side held. False
   * where the image cannot hold the layout, and then nothing is changed.
   */
  formatTrack(track: number, side: number, written: WrittenTrack): boolean;
  /**
   * The track as it lies on the disk, one turn of it, which is what the
   * controller's Read Track gives: read in the density given. An image that
   * keeps sectors says how they would lie; a track it does not have is one
   * with nothing on it.
   */
  readTrack(track: number, side: number, doubleDensity: boolean): Uint8Array;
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

/** A sector as Write Track laid it down. */
export interface WrittenSector {
  /** The four bytes of its ID, as written. They need not say where the head is. */
  track: number;
  head: number;
  sector: number;
  sizeCode: number;
  /** Bytes of data: 128, 256, 512 or 1024. */
  size: number;
  /** Its data mark: FBH, or F8H to FAH. */
  mark: number;
  data: Uint8Array;
}

/** One turn of the disk as Write Track laid it down. */
export interface WrittenTrack {
  doubleDensity: boolean;
  /** The track's bytes as they lie on the disk, with the marks and CRCs the controller wrote. */
  raw: Uint8Array;
  /** Where in `raw` each ID mark (FEH) is. */
  idMarks: number[];
  /** The sectors that are whole: an ID, a data mark, the data and its CRC. */
  sectors: WrittenSector[];
}
