/**
 * The floppy drives' disk images: which format a file is, and the blank
 * disks New Disk creates.
 *
 * @module tools/ide/lib/blank-disk
 */

export const BLANK_DISK_FORMATS = ["jv1", "jv3"] as const;
export type BlankDiskFormat = (typeof BLANK_DISK_FORMATS)[number];

export const BLANK_DISK_TRACKS = [35, 40, 80] as const;

/**
 * The extensions a disk image comes under, for what a picker offers and what
 * a drop zone says it takes: the three formats' own, and `.dsk`, which all
 * three are saved under.
 */
export const DISK_IMAGE_EXTENSIONS: readonly string[] = [".jv1", ".jv3", ".dmk", ".dsk"];

/** What a drive's file picker offers: those, and a raw sector dump, which a drive reads as JV1. */
export const DRIVE_IMAGE_EXTENSIONS: readonly string[] = [...DISK_IMAGE_EXTENSIONS, ".bin"];

/**
 * The format the drive reads a file as, from its extension - or none, when
 * the extension is `.dsk`: all three formats are saved under that name, and
 * the drive then goes by the content.
 */
export function diskFormatFromName(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "jv3") return "jv3";
  if (ext === "dmk") return "dmk";
  if (ext === "dsk") return "";
  return "jv1";
}

/** A blank, single-density disk of 10 sectors of 256 bytes a track, and the name New Disk gives it. */
export function blankDisk(format: BlankDiskFormat, tracks: number): { data: Uint8Array; name: string } {
  const sectorsPerTrack = 10;
  const bytesPerSector = 256;
  let data: Uint8Array;

  if (format === "jv1") {
    data = new Uint8Array(tracks * sectorsPerTrack * bytesPerSector);
  } else {
    // JV3: header (2901 entries × 3 + 1 write-protect) + sector data
    const headerSize = 2901 * 3 + 1;
    const totalSectors = tracks * sectorsPerTrack;
    data = new Uint8Array(headerSize + totalSectors * bytesPerSector);
    // Fill header with free entries
    for (let i = 0; i < 2901; i++) {
      data[i * 3] = 0xff;
      data[i * 3 + 1] = 0xff;
      data[i * 3 + 2] = 0xfc;
    }
    // Write actual sector entries
    let entryIdx = 0;
    for (let t = 0; t < tracks; t++) {
      for (let s = 0; s < sectorsPerTrack && entryIdx < 2901; s++) {
        data[entryIdx * 3] = t;
        data[entryIdx * 3 + 1] = s;
        // Size code 0 is 256 bytes in a used entry; the codes are not in
        // order. This wrote 1, which is 128: half of every sector a program
        // saved to a new disk was dropped.
        data[entryIdx * 3 + 2] = 0x00; // 256 bytes, single density, DAM FB
        entryIdx++;
      }
    }
    // The byte after the table: FF for a disk that can be written, 00 for a
    // protected one. It was left 00.
    data[2901 * 3] = 0xff;
  }

  return { data, name: `blank-${tracks}t.${format}` };
}

/** The drive New Disk loads into: the first empty one, or drive 0. */
/**
 * The first drive with no disk in it, or null when every drive holds one.
 *
 * It used to answer drive 0 for "none", and a new disk went in over the one
 * there - with whatever the emulated program had written to it.
 */
export function emptyDrive(drives: readonly { loaded: boolean }[]): number | null {
  const emptyIdx = drives.findIndex((d) => !d.loaded);
  return emptyIdx >= 0 ? emptyIdx : null;
}
