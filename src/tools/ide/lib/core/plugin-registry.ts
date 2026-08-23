/**
 * Hardware plugin registry — dispatches HardwarePlugin manifest entries to the
 * domain-specific registries (components, cassette codecs and formats, disk formats).
 *
 * Display adapters are registered separately, on the main thread, via registerUiPlugin.
 */

import type { HardwarePlugin } from "@/tools/ide/lib/types/hardware-plugin";
import { defaultRegistry } from "./emulator/registry";
import { cassetteCodecRegistry } from "./emulator/cassette/cassette-codec-registry";
import { cassetteFormatRegistry } from "./emulator/cassette/cassette-format-registry";
import { diskFormatRegistry } from "./emulator/disk/disk-format-registry";

/** Register a system's hardware, dispatching its entries to domain registries */
export function registerPlugin(plugin: HardwarePlugin): void {
  for (const { type, factory } of plugin.components ?? []) {
    defaultRegistry.register(type, factory);
  }

  // Raw-byte cassette encodings
  for (const codec of plugin.cassetteCodecs ?? []) {
    cassetteCodecRegistry.register(codec);
  }

  // Cassette container file parsers
  for (const format of plugin.cassetteFormats ?? []) {
    cassetteFormatRegistry.register(format);
  }

  // Disk image formats. These used to register as a module-scope side effect of importing
  // trs80/plugin.tsx, which meant the test-only bootstrap path — which never imported that
  // file — ran without them and no disk image would load.
  for (const format of plugin.diskFormats ?? []) {
    diskFormatRegistry.register(format);
  }
}
