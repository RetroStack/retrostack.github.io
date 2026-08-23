/**
 * Hardware plugin manifest.
 *
 * Each system (TRS-80, Apple I, C64, ...) declares what hardware it contributes:
 * component factories, cassette codecs and container formats, and disk formats.
 *
 * There is deliberately nothing about the UI here. This type used to carry display
 * adapters too, which meant it imported the display registry — so src/core depended on
 * React, the worker bundle carried the whole main-thread render tree, and the lint rule
 * banning that import had to stay a warning. Display adapters now live in UiPlugin,
 * next to the components they render.
 */

import type { ComponentFactory } from "@/tools/ide/lib/core/emulator/registry";
import type { CassetteCodec } from "@/tools/ide/lib/core/emulator/cassette/cassette-codec-registry";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import type { DiskFormatPlugin } from "@/tools/ide/lib/core/emulator/disk/disk-format-registry";

export interface HardwarePlugin {
  /** Unique system identifier (e.g. "trs80", "apple1", "generic") */
  id: string;

  /** Hardware component factories to register with ComponentRegistry */
  components?: { type: string; factory: ComponentFactory }[];

  /** Cassette codecs — raw-byte encodings (e.g. TRS-80 CAS, Apple 1 ACI) */
  cassetteCodecs?: CassetteCodec[];

  /** Cassette formats — container file parsers (e.g. TZX, WAV, CSW) */
  cassetteFormats?: CassetteFormat[];

  /** Disk image formats (e.g. JV1, JV3, DMK) */
  diskFormats?: DiskFormatPlugin[];
}
