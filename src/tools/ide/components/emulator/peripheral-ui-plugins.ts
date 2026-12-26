/**
 * The display half of the peripheral plugins: the panels their hardware declares.
 *
 * PeripheralPlugin.panel (src/core, worker-safe) names the panel to dock when a peripheral
 * is enabled; the ids here must match those declarations, which the panel-registry test
 * checks.
 */

import type { UiPlugin } from "./ui-plugin";
import JoystickPanel from "./JoystickPanel";
import PrinterOutputPanel from "./PrinterOutputPanel";
import StringyFloppyPanel from "./StringyFloppyPanel";

export const peripheralUiPlugin: UiPlugin = {
  id: "peripherals",
  panels: [
    { id: "printer-output", label: "Printer Output", component: PrinterOutputPanel },
    { id: "joystick", label: "Joystick", component: JoystickPanel },
    { id: "stringy-floppy", label: "Stringy Floppy", component: StringyFloppyPanel },
  ],
};
