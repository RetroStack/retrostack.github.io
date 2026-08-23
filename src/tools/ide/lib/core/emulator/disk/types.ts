/**
 * Common interface for all disk image formats.
 */
export interface DiskImage {
  readonly tracks: number;
  readonly sectorsPerTrack: number;
  readSector(track: number, sector: number): Uint8Array | null;
  writeSector(track: number, sector: number, data: Uint8Array): boolean;
  toBytes(): Uint8Array;
}
