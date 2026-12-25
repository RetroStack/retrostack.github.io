/**
 * Disk format detection and conversion logic.
 * Leverages existing DiskImage implementations (JV1, JV3, DMK).
 */

import { diskFormatRegistry } from "@/tools/ide/lib/core/emulator/disk/disk-format-registry";
import { trs80DiskFormats } from "@/tools/ide/lib/core/emulator/components/trs80/disk/formats";
import { JV1DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv1";
import { JV3DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv3";
import { DMKDiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/dmk";
import type { DiskImage, StoredSector } from "@/tools/ide/lib/core/emulator/disk/types";
import type { DiskInfo } from "./types";
import { dataCrc, idCrc } from "@/tools/ide/lib/core/emulator/disk/crc";
import { formatCount } from "@/core/lib/utils/formatting";

let registered = false;
/** The disk formats, registered on the page: the worker registers its own with the machine's plugins. */
export function ensureRegistered() {
  if (!registered) {
    for (const format of trs80DiskFormats) diskFormatRegistry.register(format);
    registered = true;
  }
}

export interface ConversionTarget {
  id: string;
  name: string;
  extension: string;
}

export const DISK_FORMATS: ConversionTarget[] = [
  { id: "jv1", name: "JV1 (simple)", extension: ".jv1" },
  { id: "jv3", name: "JV3 (flexible)", extension: ".jv3" },
  { id: "dmk", name: "DMK (raw track)", extension: ".dmk" },
];

/**
 * Read a file the user has dropped in, or say why it cannot be read.
 *
 * There was no error path here at all. A 147-byte ASCII text file named
 * `garbage.tap` was accepted as "JV1, Tracks 0, Sectors/Track 10", and clicking
 * JV3 downloaded 8,704 bytes conjured out of 147 bytes of text.
 *
 * Detection cannot prevent that on its own. JV1 is headerless, and its plugin
 * says so — `detect: () => true`, "JV1 accepts anything as fallback". That is
 * correct for the emulator's floppy drive, which has to be able to mount a real
 * JV1 image and has no signature to go on. It means the only honest check
 * available here is on the result: a disk with no tracks is not a disk.
 */
export function detectAndParse(data: Uint8Array, filename: string): {
  formatId: string;
  formatName: string;
  disk: DiskImage;
  info: DiskInfo;
} | { error: string } {
  ensureRegistered();

  // Try extension-based detection first
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  const extMap: Record<string, string> = {
    jv1: "jv1",
    jv3: "jv3",
    dmk: "dmk",
    // No entry for .dsk: all three formats are saved under that name, so it
    // says nothing, and the content decides. Read as DMK whatever it held, a
    // JV1 or a JV3 was refused as having no tracks.
  };

  const formatHint = extMap[ext];

  let disk: DiskImage;
  try {
    disk = diskFormatRegistry.create(data, formatHint);
  } catch {
    return {
      error:
        `Could not read "${filename}" as a disk image. ` +
        `Supported formats are JV1, JV3 and DMK.`,
    };
  }

  // Determine which format was used
  let formatId = formatHint ?? "unknown";
  let formatName = "Unknown";

  if (disk instanceof DMKDiskImage) {
    formatId = "dmk";
    formatName = "DMK (raw track-level)";
  } else if (disk instanceof JV3DiskImage) {
    formatId = "jv3";
    formatName = "JV3 (flexible)";
  } else if (disk instanceof JV1DiskImage) {
    formatId = "jv1";
    formatName = "JV1 (simple)";
  }

  // A disk with no tracks is not a disk. This is what a misidentified file
  // looks like when it does slip through: "Tracks 0, Sectors/Track 10".
  if (disk.tracks <= 0 || disk.sectorsPerTrack <= 0) {
    return {
      error:
        `"${filename}" was read as ${formatId.toUpperCase()} but contains no tracks. ` +
        `It is probably not a disk image.`,
    };
  }

  // ...and neither is one that claims more geometry than it has bytes for.
  //
  // The zero-track gate above only catches formats that compute their track
  // count from the file size. DMK reads it straight out of byte 1 of the header,
  // so 81 bytes of prose beginning "This is..." reported 104 tracks — 'h' — and
  // was offered for conversion to JV1 and JV3. Every one of `.dmk`, `.dsk` and
  // an unhinted file went that way; only `.jv1` was caught.
  //
  // Sector payload alone is the floor: a real DMK holds raw track data, gaps and
  // IDAM tables on top of it, so this never refuses a genuine image.
  const claimedBytes = disk.tracks * disk.sectorsPerTrack * 256;
  if (claimedBytes > data.length) {
    return {
      error:
        `"${filename}" was read as ${formatId.toUpperCase()} claiming ${disk.tracks} tracks ` +
        `of ${disk.sectorsPerTrack} sectors, which needs ${claimedBytes} bytes — the file is ` +
        `${data.length} bytes. It is probably not a disk image.`,
    };
  }

  const totalSectors = disk.tracks * disk.sectorsPerTrack;
  const info: DiskInfo = {
    tracks: disk.tracks,
    sectorsPerTrack: disk.sectorsPerTrack,
    totalSectors,
    totalBytes: totalSectors * 256,
  };

  return { formatId, formatName, disk, info };
}

/** What converting a disk to one format would do to it, worked out before it is done. */
export interface ConversionReport {
  /** Why the disk cannot be written in the format at all, or null when it can. */
  refused: string | null;
  /** What the disk holds that the converted image will not, a sentence each. */
  losses: string[];
}

const count = (sectors: readonly unknown[]) => formatCount(sectors.length, "sector");

/**
 * What converting `source` to `targetFormat` would lose, and whether it can
 * be done at all.
 *
 * The converter carries a disk across as the drive reads it: side 0, in
 * 256-byte sectors, and writes it with normal data marks; single density,
 * unless it is writing a DMK, where each sector keeps its own. Whatever else
 * the file held used to be dropped without a word. And a JV1 was written
 * that could not be read back: it is ten sectors a track end to end and
 * nothing else.
 */
export function conversionReport(source: DiskImage, targetFormat: string): ConversionReport {
  const all = source.sectors();
  const side0 = all.filter((sector) => sector.side === 0);
  const sizes = [...new Set(side0.filter((sector) => sector.size !== 256).map((sector) => sector.size))].sort((a, b) => a - b);
  const perTrack = `${source.sectorsPerTrack} sectors a track`;

  if (targetFormat === "jv1") {
    const has = [...(source.sectorsPerTrack !== 10 ? [perTrack] : []), ...(sizes.length > 0 ? [`sectors of ${sizes.join(", ")} bytes`] : [])];
    if (has.length > 0) {
      return { refused: `JV1 holds 10 sectors of 256 bytes on every track and nothing else. This disk has ${has.join(" and ")}.`, losses: [] };
    }
  }
  if (targetFormat === "dmk") {
    const { refused } = dmkLayout(source);
    if (refused) return { refused, losses: [] };
  }

  const side1 = all.filter((sector) => sector.side !== 0);
  const double = side0.filter((sector) => sector.doubleDensity);
  const otherSizes = side0.filter((sector) => sector.size !== 256);
  const special = side0.filter((sector) => sector.specialMark);
  return {
    refused: null,
    losses: [
      ...(side1.length > 0 ? [`Side 1 (${count(side1)}): left out. Only side 0 is converted.`] : []),
      ...(double.length > 0 && targetFormat !== "dmk" ? [`Double density (${count(double)}): written as single density.`] : []),
      ...(otherSizes.length > 0 ? [`Sectors that are not 256 bytes (${count(otherSizes)}, of ${sizes.join(", ")} bytes): written as 256 bytes, cut short or filled out with zeros.`] : []),
      ...(special.length > 0 ? [`Deleted-data and other special data marks (${count(special)}): written as normal data marks.`] : []),
    ],
  };
}

/** A DMK track's table of pointers, which the track's bytes follow. */
const DMK_TABLE = 128;
/** The track of an image that is single density throughout, with every byte there once; and of one that is not. */
const DMK_SINGLE_TRACK = 0x0c80;
const DMK_TRACK = 0x1900;
/** What a sector takes on a track. Single density: ID field, gap, mark, data, CRC. Double has sync before both marks and a gap after. */
const DMK_SINGLE_SECTOR = 7 + 22 + 1 + 256 + 2;
const DMK_DOUBLE_SECTOR = 12 + 3 + 7 + 22 + 12 + 3 + 1 + 256 + 2 + 24;

/**
 * How a disk goes into a DMK: side 0's sectors a track at a time, in the
 * order the image has them and each in its own density, and whether every
 * track has room for its own.
 *
 * A disk that is single density throughout is written as it always was: a
 * track of C80H, marked as holding every byte once. Any other gets the full
 * 1900H, where a single-density sector's bytes are there twice.
 */
function dmkLayout(source: DiskImage) {
  const tracks: StoredSector[][] = Array.from({ length: source.tracks }, () => []);
  for (const sector of source.sectors()) {
    const track = sector.side === 0 ? tracks[sector.track] : undefined;
    if (track && !track.some((other) => other.sector === sector.sector)) track.push(sector);
  }
  const single = tracks.every((track) => track.every((sector) => !sector.doubleDensity));
  const trackLength = single ? DMK_SINGLE_TRACK : DMK_TRACK;
  const taken = (sector: StoredSector) => (sector.doubleDensity ? DMK_DOUBLE_SECTOR : DMK_SINGLE_SECTOR * (single ? 1 : 2));
  const full = tracks.findIndex((track) => track.reduce((sum, sector) => sum + taken(sector), 0) > trackLength - DMK_TABLE);

  let refused: string | null = null;
  if (full >= 0) {
    const doubles = tracks[full]!.filter((sector) => sector.doubleDensity).length;
    const total = tracks[full]!.length;
    const has = doubles === total ? `${total} double-density sectors` : doubles === 0 ? `${total} single-density sectors` : `${total} sectors, ${doubles} of them double density`;
    refused = `A DMK track holds 18 double-density sectors of 256 bytes, or 10 single-density ones. Track ${full} of this disk has ${has}.`;
  }
  return { tracks, single, trackLength, refused };
}

/** Write a disk as a DMK: a 16-byte header, then each track as its table of pointers and its bytes. */
function writeDmk(source: DiskImage): Uint8Array {
  const { tracks, single, trackLength } = dmkLayout(source);
  const headerSize = 16;
  const output = new Uint8Array(headerSize + source.tracks * trackLength);

  output[0] = 0x00; // writable
  output[1] = source.tracks;
  output[2] = trackLength & 0xff;
  output[3] = (trackLength >> 8) & 0xff;
  // Single-sided is bit 4. 0x80 is "ignore density", so that once wrote an
  // image that declared itself double-sided. Bit 6 says single density
  // throughout, with every byte there once; without it a single-density
  // sector is read as holding each byte twice, which is how one is written
  // onto a disk that has double density too.
  output[4] = single ? 0x50 : 0x10;

  tracks.forEach((sectors, t) => {
    const start = headerSize + t * trackLength;
    let at = start + DMK_TABLE;
    // The table is filled in order, not by sector number: its first empty
    // entry is where a reader stops, so a disk numbered from 1 came out empty.
    let entry = 0;

    for (const { track, sector, doubleDensity } of sectors) {
      const sectorData = source.readSector(track, sector);
      if (!sectorData) continue;
      const copies = doubleDensity || single ? 1 : 2;
      const put = (bytes: ArrayLike<number>) => {
        for (let i = 0; i < bytes.length; i++) for (let copy = 0; copy < copies; copy++) output[at++] = bytes[i]!;
      };
      /** The run of zeros and three A1 sync bytes a double-density mark follows, and its CRC starts from. */
      const sync = () => {
        if (doubleDensity) put([...new Array<number>(12).fill(0x00), 0xa1, 0xa1, 0xa1]);
      };

      sync();
      // The pointer is to the ID's mark, with the top bit for double density.
      const pointer = (at - start) | (doubleDensity ? 0x8000 : 0);
      output[start + entry * 2] = pointer & 0xff;
      output[start + entry * 2 + 1] = pointer >> 8;
      entry++;

      // The ID field and its CRC, high byte first. Both CRC bytes were once
      // left zero, and a controller that checks the field read every sector as bad.
      const id = [track, 0, sector, 1]; // track, head, sector, size code (256 bytes)
      const idCheck = idCrc(id, doubleDensity);
      put([0xfe, ...id, idCheck >> 8, idCheck & 0xff]);
      put(new Array<number>(22).fill(0x4e));
      sync();
      const body = sectorData.subarray(0, 256);
      const dataCheck = dataCrc(0xfb, body, doubleDensity);
      put([0xfb]);
      put(body);
      put([dataCheck >> 8, dataCheck & 0xff]);
      if (doubleDensity) put(new Array<number>(24).fill(0x4e));
    }
  });

  return output;
}

/**
 * Convert a disk image to another format by reading all sectors
 * and writing them to the target format.
 *
 * Throws, with the reason, for a disk the format cannot hold: see
 * `conversionReport`.
 */
export function convertDisk(
  sourceData: Uint8Array,
  sourceFormat: string,
  targetFormat: string
): Uint8Array {
  ensureRegistered();

  const source = diskFormatRegistry.create(sourceData, sourceFormat);
  const { refused } = conversionReport(source, targetFormat);
  if (refused) throw new Error(refused);

  switch (targetFormat) {
    case "jv1": {
      // JV1: simple sequential sectors, 256 bytes each
      const totalBytes = source.tracks * source.sectorsPerTrack * 256;
      const output = new Uint8Array(totalBytes);
      for (let t = 0; t < source.tracks; t++) {
        for (let s = 0; s < source.sectorsPerTrack; s++) {
          const data = source.readSector(t, s);
          if (data) {
            const offset = (t * source.sectorsPerTrack + s) * 256;
            output.set(data.subarray(0, 256), offset);
          }
        }
      }
      return output;
    }

    case "jv3": {
      // JV3: header with 2901 entries + sector data
      const headerEntries = 2901;
      const headerSize = headerEntries * 3 + 1;
      const sectorCount = source.tracks * source.sectorsPerTrack;
      const output = new Uint8Array(headerSize + sectorCount * 256);

      // Fill header with free entries
      for (let i = 0; i < headerEntries; i++) {
        output[i * 3] = 0xff;
        output[i * 3 + 1] = 0xff;
        output[i * 3 + 2] = 0xfc;
      }
      // The byte after the table: FF for a disk that can be written. Left 00, the image said it was protected.
      output[headerEntries * 3] = 0xff;

      let entryIdx = 0;
      let dataOffset = headerSize;
      for (let t = 0; t < source.tracks; t++) {
        for (let s = 0; s < source.sectorsPerTrack; s++) {
          if (entryIdx >= headerEntries) break;
          const data = source.readSector(t, s);
          if (data) {
            // Entry: track, sector, flags. Size code 0 is 256 bytes for a used entry
            // (the codes are not in ascending order); this wrote 1, which is 128.
            output[entryIdx * 3] = t;
            output[entryIdx * 3 + 1] = s;
            output[entryIdx * 3 + 2] = 0x00; // 256 bytes, single density, DAM=0xFB
            output.set(data.subarray(0, 256), dataOffset);
            dataOffset += 256;
            entryIdx++;
          }
        }
      }

      return output.subarray(0, dataOffset);
    }

    case "dmk":
      return writeDmk(source);

    default:
      throw new Error(`Unsupported target format: ${targetFormat}`);
  }
}

