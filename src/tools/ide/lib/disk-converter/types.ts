/** Geometry of a parsed disk image, as shown by the disk converter. */
export interface DiskInfo {
  tracks: number;
  sectorsPerTrack: number;
  totalSectors: number;
  totalBytes: number;
}
