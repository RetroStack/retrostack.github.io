/**
 * Pin tables and layout for DIP-packaged devices (the 74xx series).
 *
 * A DIP device is described once, as a pin table: which pin sits in which
 * slot on which side. `dipLayout` turns that table into the DeviceLayout the
 * runtime needs and `DipPackage` draws it, so a device file never spells out
 * a coordinate.
 */
import type { PinConfiguration, PinName } from "@/tools/logic/lib/types";
import type { DeviceLayout } from "@/tools/logic/lib/devices/device-definition";

/** Length of every pin line, body edge to wire endpoint. */
export const DIP_PIN_LENGTH = 20;
/** Vertical distance between neighbouring slots. */
export const DIP_PIN_SPACING = 16;
/** Body width unless the table overrides it. */
export const DIP_BODY_WIDTH = 60;

export type DipPinKind = "input" | "output" | "bidirectional";

export interface DipPin {
  name: PinName;
  /**
   * Vertical position in units of DIP_PIN_SPACING from the body centre,
   * negative upwards. Integer or half-integer: a 14-pin package uses -3 to 3,
   * a 16-pin package -3.5 to 3.5, a 20-pin package -4.5 to 4.5, a 28-pin
   * package -6.5 to 6.5.
   */
  slot: number;
  /** Defaults to "input". */
  kind?: DipPinKind;
  /** Outputs only: whether the pin can start propagation. Defaults to false. */
  initiator?: boolean;
  /**
   * Outputs and bidirectional pins only: the pin is open-collector by
   * construction, so the marker is always drawn whatever the user's pinConfig
   * says, and the layout says so too, for the runtime's diagnostics. The
   * compute function models the behaviour.
   */
  openCollector?: boolean;
}

export interface DipPinTable {
  /** Sets the body height: half the pins per side, one slot each. */
  pinCount: 14 | 16 | 20 | 24 | 28;
  /** Top to bottom. */
  left: readonly DipPin[];
  /** Top to bottom. */
  right: readonly DipPin[];
  /** Defaults to DIP_BODY_WIDTH. */
  bodyWidth?: number;
}

export function dipBodyWidth(table: DipPinTable): number {
  return table.bodyWidth ?? DIP_BODY_WIDTH;
}

export function dipBodyHeight(table: DipPinTable): number {
  return (table.pinCount / 2) * DIP_PIN_SPACING;
}

export function dipPinY(pin: DipPin): number {
  return pin.slot * DIP_PIN_SPACING;
}

/**
 * The DeviceLayout of a pin table: left pins at x = -DIP_PIN_LENGTH, right
 * pins at x = bodyWidth + DIP_PIN_LENGTH, y = slot * DIP_PIN_SPACING.
 */
export function dipLayout(table: DipPinTable): DeviceLayout {
  const width = dipBodyWidth(table);
  const pins: PinConfiguration = {};

  const place = (pin: DipPin, x: number) => {
    if (!Number.isInteger(pin.slot * 2)) {
      throw new Error(`DIP pin ${pin.name}: slot ${pin.slot} is not a multiple of 0.5`);
    }
    // Half the pins to a side, one slot each, about the middle: a 20-pin body ends at 4.5.
    if (Math.abs(pin.slot) > table.pinCount / 4 - 0.5) {
      throw new Error(`DIP pin ${pin.name}: slot ${pin.slot} is off the body of a ${table.pinCount}-pin package`);
    }
    if (pin.name in pins) {
      throw new Error(`DIP pin ${pin.name} is listed twice`);
    }
    const y = dipPinY(pin);
    const kind = pin.kind ?? "input";
    // Only where it is so: a layout without the key is what every other pin has
    const openCollector = pin.openCollector ? { openCollector: true } : {};
    if (kind === "output") {
      pins[pin.name] = { x, y, direction: "output", initiator: pin.initiator ?? false, ...openCollector };
    } else if (pin.initiator !== undefined) {
      throw new Error(`DIP pin ${pin.name}: only outputs can be initiators`);
    } else if (kind === "input" && pin.openCollector !== undefined) {
      throw new Error(`DIP pin ${pin.name}: an input cannot be open-collector`);
    } else if (kind === "bidirectional") {
      pins[pin.name] = { x, y, direction: kind, ...openCollector };
    } else {
      pins[pin.name] = { x, y, direction: kind };
    }
  };

  for (const pin of table.left) place(pin, -DIP_PIN_LENGTH);
  for (const pin of table.right) place(pin, width + DIP_PIN_LENGTH);

  return { width, height: dipBodyHeight(table), pins };
}
