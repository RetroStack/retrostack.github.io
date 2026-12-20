/**
 * TRS-80 disk formats (JV1, JV3, DMK).
 *
 * These used to register themselves as a module-scope side effect of importing the TRS-80
 * plugin, which meant the second bootstrap path — the one the tests used, which never
 * imported that file — ran without them and could not open a disk image at all. They are
 * now declared on the plugin manifest like everything else it contributes.
 */

import type { DiskFormatPlugin } from "@/tools/ide/lib/core/emulator/disk/disk-format-registry";
import { JV1DiskImage } from "./jv1";
import { JV3DiskImage } from "./jv3";
import { DMKDiskImage } from "./dmk";

export const trs80DiskFormats: DiskFormatPlugin[] = [
  {
    id: "dmk",
    extensions: [".dmk", ".dsk"],
    priority: 30,
    create: (data) => new DMKDiskImage(data),
    detect: (data) => {
      if (data.length < 16) return false;
      const trackCount = data[1];
      const trackLength = data[2] | (data[3] << 8);
      if (trackCount < 20 || trackCount > 96) return false;
      if (trackLength < 0x0c80 || trackLength > 0x3000) return false;
      const expectedSize = 16 + trackCount * trackLength;
      return data.length >= expectedSize * 0.9 && data.length <= expectedSize * 2.1;
    },
  },
  {
    id: "jv3",
    extensions: [".jv3"],
    priority: 20,
    create: (data) => new JV3DiskImage(data),
    detect: (data) => {
      if (data.length <= 8704) return false;
      let validEntries = 0;
      let freeEntries = 0;
      const sectors = new Set<number>();
      for (let i = 0; i < Math.min(100, 2901); i++) {
        const t = data[i * 3];
        const s = data[i * 3 + 1];
        const f = data[i * 3 + 2];
        if (t === 0xff && s === 0xff && (f & 0xfc) === 0xfc) {
          freeEntries++;
        } else if (t < 96 && s < 30) {
          validEntries++;
          // Track, sector and side (flag bit 4).
          sectors.add((t << 9) | (s << 1) | ((f >> 4) & 1));
        } else {
          break;
        }
      }
      // A table names each sector once. A file that opens with a run of one
      // byte - a JV1 whose first sector is blank - reads as one sector named
      // over and over, and is not a table.
      return validEntries + freeEntries >= 10 && validEntries > 0 && sectors.size * 2 >= validEntries;
    },
  },
  {
    id: "jv1",
    extensions: [".jv1"],
    priority: 10, // lowest — fallback
    create: (data) => new JV1DiskImage(data),
    detect: () => true, // JV1 accepts anything as fallback
  },
];
