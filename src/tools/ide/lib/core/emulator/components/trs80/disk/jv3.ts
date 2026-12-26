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
import type { DiskImage, StoredSector, WrittenSector, WrittenTrack } from "@/tools/ide/lib/core/emulator/disk/types";
import { trackBytesOf, trackOf } from "@/tools/ide/lib/core/emulator/disk/track-format";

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

/** One place in the table, in use or free, with the data it describes. */
interface Place {
  free: boolean;
  /** The entry's three bytes while it is in use. */
  track: number;
  sector: number;
  flags: number;
  size: number;
  data: Uint8Array;
}

/**
 * The data mark's two bits of a used entry's flags. Single density keeps all
 * four of the 1771's marks; double density has a normal mark and a deleted
 * one, which is all a 179x can tell apart.
 */
function markFlags(mark: number, doubleDensity: boolean): number {
  if (doubleDensity) return mark === 0xf8 || mark === 0xf9 ? 0x20 : 0x00;
  return { 0xfb: 0x00, 0xfa: 0x20, 0xf9: 0x40, 0xf8: 0x60 }[mark] ?? 0x00;
}

/** The data mark a used entry's flags name. */
function markOf(flags: number): number {
  const code = (flags >> 5) & 3;
  if (flags & 0x80) return code === 1 ? 0xf8 : 0xfb;
  return [0xfb, 0xfa, 0xf9, 0xf8][code]!;
}

export class JV3DiskImage implements DiskImage {
  private data: Uint8Array;
  private sectorIndex = new Map<string, SectorEntry>();
  private stored: StoredSector[] = [];
  /** The table's places up to the last one in use, in the file's order. */
  private places: Omit<Place, "data">[] = [];
  /** Where the data the table describes would end, free places and all: a second table follows there, in a file long enough to hold one. */
  private blockEnd = JV3_HEADER_SIZE;
  tracks = 0;
  sectorsPerTrack = 0;
  readonly writeProtected: boolean;

  constructor(data: Uint8Array) {
    this.data = new Uint8Array(data);
    this.writeProtected = data[JV3_HEADER_SIZE - 1] === 0x00;
    this.index();
  }

  /** Read the table: which sectors the file holds, and where. */
  private index(): void {
    const data = this.data;
    this.sectorIndex.clear();
    this.stored = [];
    const places: Omit<Place, "data">[] = [];
    let lastInUse = -1;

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
        places.push({ free: true, track, sector, flags, size });
        dataOffset += size;
        continue;
      }

      const size = SECTOR_SIZES_USED[flags & 0x03];
      places.push({ free: false, track, sector, flags, size });
      lastInUse = i;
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

    this.places = places.slice(0, lastInUse + 1);
    this.blockEnd = dataOffset;
    this.tracks = maxTrack + 1;
    this.sectorsPerTrack = maxSector + 1;
  }

  /**
   * The track's own sectors are freed, each keeping its size and its place.
   * A new sector takes a free place of its size where there is one, and the
   * end otherwise; what is free after the last sector in use is cut off. (As
   * Tim Mann's dskspec.html sets out for a JV3.)
   *
   * A sector is known by the track its ID names, so one that names another
   * track than the head is on cannot be kept; nor can more sectors than the
   * table has places. A file with a second table is left alone.
   */
  formatTrack(track: number, side: number, written: WrittenTrack): boolean {
    if (written.sectors.some((sector) => sector.track !== track)) return false;
    if (this.data.length >= this.blockEnd + JV3_HEADER_SIZE) return false;

    const places = this.placesWithData();
    for (const place of places) {
      if (!place.free && place.track === track && ((place.flags >> 4) & 1) === side) place.free = true;
    }
    for (const sector of written.sectors) {
      const flags = SECTOR_SIZES_USED.indexOf(sector.size) | (side ? 0x10 : 0) | markFlags(sector.mark, written.doubleDensity) | (written.doubleDensity ? 0x80 : 0);
      const place: Place = { free: false, track: sector.track, sector: sector.sector, flags, size: sector.size, data: sector.data };
      const at = places.findIndex((candidate) => candidate.free && candidate.size === sector.size);
      if (at >= 0) places[at] = place;
      else places.push(place);
    }
    while (places.length > 0 && places[places.length - 1]!.free) places.pop();
    if (places.length > JV3_HEADER_ENTRIES) return false;

    const out = new Uint8Array(JV3_HEADER_SIZE + places.reduce((total, place) => total + place.size, 0));
    // A place past the last in use is a free one of 256 bytes, as a new disk's are.
    for (let i = 0; i < JV3_HEADER_ENTRIES; i++) out.set([0xff, 0xff, 0xff], i * 3);
    out[JV3_HEADER_SIZE - 1] = this.data[JV3_HEADER_SIZE - 1]!;
    let offset = JV3_HEADER_SIZE;
    places.forEach((place, i) => {
      out.set(place.free ? [0xff, 0xff, 0xfc | SECTOR_SIZES_FREE.indexOf(place.size)] : [place.track, place.sector, place.flags], i * 3);
      out.set(place.data, offset);
      offset += place.size;
    });
    this.data = out;
    this.index();
    return true;
  }

  /** Each place with the data it describes. A file cut short holds less than its table says: what is missing reads as zeroes. */
  private placesWithData(): Place[] {
    let offset = JV3_HEADER_SIZE;
    return this.places.map((place) => {
      const data = new Uint8Array(place.size);
      data.set(this.data.subarray(offset, offset + place.size));
      offset += place.size;
      return { ...place, data };
    });
  }

  /**
   * The sectors of the track and side that were written in the density
   * given, as they would lie on the disk, in the file's order. A sector's ID
   * says the side it is on: the format does not keep the byte itself.
   */
  readTrack(track: number, side: number, doubleDensity: boolean): Uint8Array {
    const sectors: WrittenSector[] = this.placesWithData()
      .filter((place) => !place.free && place.track === track && ((place.flags >> 4) & 1) === side && ((place.flags & 0x80) !== 0) === doubleDensity)
      .map((place) => ({ track, head: side, sector: place.sector, sizeCode: Math.log2(place.size / 128), size: place.size, mark: markOf(place.flags), data: place.data }));
    return trackOf(sectors, doubleDensity, trackBytesOf(doubleDensity));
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
