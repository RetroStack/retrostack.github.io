/**
 * Disk images built a field at a time from the formats' definitions, for the
 * tests that hold the readers and the converter to them.
 *
 * JV3 as Tim Mann's dskspec.html has it; DMK as xtrs's trs_disk.c reads it.
 */
import { dataCrc, idCrc } from "@/tools/ide/lib/core/emulator/disk/crc";

export interface FixtureSector {
  track: number;
  sector: number;
  data: Uint8Array;
  /** 0 or 1. */
  side?: number;
  /** The data mark: FBH unless given. */
  mark?: number;
  doubleDensity?: boolean;
}

/** `length` bytes that differ from their neighbours and from another seed's. */
export const pattern = (seed: number, length = 256) => Uint8Array.from({ length }, (_, index) => (seed + index * 3) & 0xff);

/** Every sector of a disk of `tracks` by `sectorsPerTrack`, each filled from its own position. */
export function sectorsOf(tracks: number, sectorsPerTrack: number, extra: Partial<FixtureSector> = {}, size = 256): FixtureSector[] {
  const sectors: FixtureSector[] = [];
  for (let track = 0; track < tracks; track++) {
    for (let sector = 0; sector < sectorsPerTrack; sector++) {
      sectors.push({ track, sector, data: pattern(track * sectorsPerTrack + sector + 1, size), ...extra });
    }
  }
  return sectors;
}

const JV3_ENTRIES = 2901;
/** A used entry's size code: the codes are not in order. */
const JV3_SIZE_CODE: Record<number, number> = { 256: 0, 128: 1, 1024: 2, 512: 3 };

/** A JV3 image holding `sectors`, in the order given. */
export function jv3Image(sectors: FixtureSector[]): Uint8Array {
  const header = JV3_ENTRIES * 3 + 1;
  const out = new Uint8Array(header + sectors.reduce((total, sector) => total + sector.data.length, 0));
  for (let i = 0; i < JV3_ENTRIES; i++) out.set([0xff, 0xff, 0xff], i * 3);
  out[JV3_ENTRIES * 3] = 0xff;
  let at = header;
  sectors.forEach((sector, index) => {
    // Data mark codes: 00 is FBH in both densities; 20H is FAH single, F8H double.
    const mark = sector.mark === undefined || sector.mark === 0xfb ? 0x00 : 0x20;
    const flags = (sector.doubleDensity ? 0x80 : 0) | mark | (sector.side ? 0x10 : 0) | JV3_SIZE_CODE[sector.data.length]!;
    out.set([sector.track, sector.sector, flags], index * 3);
    out.set(sector.data, at);
    at += sector.data.length;
  });
  return out;
}

export interface DmkTrack {
  density: "single" | "double";
  /** Whether a single-density track holds every byte twice, as the format has it unless the header says otherwise. */
  doubled: boolean;
  sectors: FixtureSector[];
}

/**
 * A DMK image of the tracks given, in the order the file holds them: for two
 * sides, side 0 then side 1 of each cylinder.
 */
export function dmkImage(options: number, tracks: DmkTrack[], sides = 1): Uint8Array {
  const TRACK_LENGTH = 0x1900;
  const out = new Uint8Array(16 + tracks.length * TRACK_LENGTH);
  out[1] = tracks.length / sides;
  out[2] = TRACK_LENGTH & 0xff;
  out[3] = TRACK_LENGTH >> 8;
  out[4] = options;
  tracks.forEach(({ density, doubled, sectors }, t) => {
    const start = 16 + t * TRACK_LENGTH;
    const double = density === "double";
    let at = start + 128;
    const put = (...bytes: number[]) => {
      for (const byte of bytes) for (let copy = 0; copy < (doubled ? 2 : 1); copy++) out[at++] = byte;
    };
    sectors.forEach(({ track, sector, data, side = 0, mark = 0xfb }, index) => {
      put(...new Array<number>(8).fill(double ? 0x4e : 0xff));
      if (double) put(0xa1, 0xa1, 0xa1);
      const pointer = (at - start) | (double ? 0x8000 : 0);
      out[start + index * 2] = pointer & 0xff;
      out[start + index * 2 + 1] = pointer >> 8;
      const id = [track, side, sector, Math.log2(data.length / 128)];
      const idCheck = idCrc(id, double);
      put(0xfe, ...id, idCheck >> 8, idCheck & 0xff);
      put(...new Array<number>(11).fill(double ? 0x4e : 0xff));
      if (double) put(0xa1, 0xa1, 0xa1);
      const dataCheck = dataCrc(mark, data, double);
      put(mark, ...data, dataCheck >> 8, dataCheck & 0xff);
    });
  });
  return out;
}
