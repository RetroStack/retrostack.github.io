/**
 * The peripherals' bus component factories, for the realm that runs the
 * machine. What peripherals there are is `catalog.ts`, which the page reads
 * too and which names none of these classes.
 */
import type { ComponentRegistry } from "@/tools/ide/lib/core/emulator/registry";

import { EpsonMX80 } from "./epson-mx80";
import { ScreenPrinter } from "./screen-printer";
import { VotraxSC01 } from "./votrax-sc01";
import { Trs80Joystick } from "./trs80-joystick";
import { Orchestra85 } from "./orchestra85";
import { StringyFloppy } from "./stringy-floppy";

/** Register component factories in the component registry */
export function registerPeripheralComponents(registry: ComponentRegistry): void {
  registry.register("epson-mx80", (id, config) => new EpsonMX80(id, config));
  registry.register("screen-printer", (id, config) => new ScreenPrinter(id, config));
  registry.register("votrax-sc01", (id, config) => new VotraxSC01(id, config));
  registry.register("trs80-joystick", (id, config) => new Trs80Joystick(id, config));
  registry.register("orchestra-85", (id, config) => new Orchestra85(id, config));
  registry.register("stringy-floppy", (id, config) => new StringyFloppy(id, config));
}
