/**
 * Hardware registration — the single entry point for everything the emulator needs to
 * build and run a machine.
 *
 * This used to be one of two bootstrap paths. The other, registerAllComponents(), had zero
 * production callers, registered only five of the component plugins, and never imported
 * the TRS-80 disk formats — yet it was the path every machine test used. Testing the
 * bootstrap nothing ships is what let the two diverge. There is one path now.
 *
 * Display adapters are NOT registered here: they are main-thread React, and this module is
 * imported by the emulator worker. See registerAllUiPlugins().
 */

import { registerPlugin } from "./plugin-registry";
import { registerCpuComponents } from "./emulator/register-cpus";
import { registerAllCassetteFormats } from "./emulator/cassette/formats";
import { registerPeripheralComponents, registerAllPeripherals } from "./emulator/components/peripherals/register";
import { defaultRegistry } from "./emulator/registry";

// System plugins
import genericPlugin from "./emulator/components/generic/plugin";
import chipsPlugin from "./emulator/components/chips/plugin";
import trs80Plugin from "./emulator/components/trs80/plugin";
import apple1Plugin from "./emulator/components/apple1/plugin";
import c64Plugin from "./emulator/components/c64/plugin";

let registered = false;

export function registerAllPlugins(): void {
  if (registered) return;
  registered = true;

  // Core component plugins
  registerPlugin(genericPlugin);
  registerPlugin(chipsPlugin);

  // System-specific plugins (components, disk formats, cassette codecs)
  registerPlugin(trs80Plugin);
  registerPlugin(apple1Plugin);
  registerPlugin(c64Plugin);

  // CPU components (wraps CpuDefinitions as BusComponents)
  registerCpuComponents();

  // Cassette container file format parsers (TZX, TAP, CAS, WAV, etc.)
  registerAllCassetteFormats();

  // Peripheral component factories and the peripheral plugin catalog
  registerPeripheralComponents(defaultRegistry);
  registerAllPeripherals();
}
