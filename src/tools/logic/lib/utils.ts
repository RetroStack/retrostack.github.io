/**
 * Utility functions for the logic simulation system
 */

import type {
  LogicValue,
  ComponentMode,
  SignalValue,
  BusValue,
  PinWidth,
  PinConfigOptions,
} from "@/tools/logic/lib/types";
import {
  isBusValue,
  SINGLE_BIT_KEY,
  getPinSignalNames,
} from "@/tools/logic/lib/types";
import { SIGNAL_COLORS } from "@/tools/logic/lib/constants";
import { formatCount } from "@/core/lib/utils/formatting";

/**
 * Get the display color for a logic value
 */
export const getSignalColor = (value: LogicValue): string => {
  if (value === undefined) return SIGNAL_COLORS.invalid;
  if (value === null) return SIGNAL_COLORS.highZ;
  return value ? SIGNAL_COLORS.high : SIGNAL_COLORS.low;
};

/**
 * Get the display color based on mode and value
 * - edit mode: Gray (edit color) - for drag/drop layout and configuration
 * - run/debug mode: Actual signal colors
 */
export const getDisplayColor = (value: LogicValue, mode: ComponentMode): string => {
  if (mode === "edit") return SIGNAL_COLORS.edit;
  return getSignalColor(value);
};

/**
 * Get the display color for a signal value based on mode
 * - edit mode: Gray (edit color) - for drag/drop layout and configuration
 * - run/debug mode: Actual signal colors (handles both single-bit and bus)
 */
export const getDisplayValueColor = (value: SignalValue, mode: ComponentMode): string => {
  if (mode === "edit") return SIGNAL_COLORS.edit;
  return getSignalValueColor(value);
};

/**
 * Apply inversion to a single input value with tri-state support
 * null and undefined values pass through unchanged
 */
export const applyInversion = (value: LogicValue, inverted: boolean): LogicValue => {
  if (value === null || value === undefined) return value;
  return inverted ? !value : value;
};

/**
 * What a probe on a pin reads: the value an output drives, the value that
 * reaches an input, and on a pin that is both, the value it drives or else
 * the one that reaches it. Invalid (`undefined`, a conflict between drivers)
 * is read as Invalid; only a pin that has no value yet reads High-Z.
 *
 * The sniffers, the truth table and the agent's reads each did this with
 * `?? null`, which turns Invalid into High-Z, and with no case for a pin that
 * is both, which a Reference Point's, a switch's and a pull resistor's are.
 */
export const readPinValue = (
  context: { input: ReadonlyMap<string, SignalValue>; output: ReadonlyMap<string, SignalValue> },
  direction: "input" | "output" | "bidirectional" | undefined,
  pinName: string,
): SignalValue => {
  const held = (values: ReadonlyMap<string, SignalValue>) => (values.has(pinName) ? values.get(pinName) : null);
  if (direction === undefined) return null;
  if (direction === "input") return held(context.input);
  const driven = held(context.output);
  return direction === "bidirectional" && driven === null ? held(context.input) : driven;
};

/**
 * Get the raw (pre-inversion) input value for UI display
 * The input map stores values after inversion was applied during propagation.
 * This function reverses that inversion to get the original wire value.
 * Use this for displaying pin states in the UI.
 * Note: For single-bit pins only. Returns LogicValue even though input map may contain SignalValue.
 */
export const getRawInput = (
  input: Map<string, SignalValue>,
  pinConfig: Map<string, PinConfigOptions>,
  pinName: string,
): LogicValue => {
  const storedValue = input.get(pinName);
  // For single-bit pins, the value is LogicValue. A bus has no one raw value:
  // Invalid, which is how the devices that call this draw it. Nothing is
  // logged: this runs in every render of a device, and knows no device to name.
  if (isBusValue(storedValue)) return undefined;
  const pinOpts = pinConfig.get(pinName) ?? {};
  // Inversion is its own inverse, so applying it again recovers the raw value
  return applyInversion(storedValue, pinOpts.inverted ?? false);
};

/**
 * Apply open-collector behavior to an output value
 * When open-collector is enabled:
 * - LOW (false) drives actively
 * - HIGH (true) becomes HIGH-Z (null)
 * - HIGH-Z (null) stays HIGH-Z
 * - Invalid (undefined) stays invalid
 */
export const applyOpenCollector = (value: LogicValue, openCollector: boolean): LogicValue => {
  if (!openCollector) return value;
  if (value === undefined) return undefined;
  if (value === null) return null;
  // Open-collector: can only drive LOW, HIGH becomes HIGH-Z
  return value ? null : false;
};

/**
 * A logic value as one character, for every panel and for an agent's
 * reading: 1, 0, Z for floating (High-Z) and X for invalid, which is what two
 * drivers that disagree make and what a fault or an undecided control makes.
 */
export const formatLogicValue = (value: LogicValue): string => {
  if (value === undefined) return "X";
  if (value === null) return "Z";
  return value ? "1" : "0";
};

/**
 * Check if a value represents a rising edge
 */
export const isRisingEdge = (prevValue: LogicValue, currentValue: LogicValue): boolean => {
  return prevValue === false && currentValue === true;
};

/**
 * Check if a value represents a falling edge
 */
export const isFallingEdge = (prevValue: LogicValue, currentValue: LogicValue): boolean => {
  return prevValue === true && currentValue === false;
};

/**
 * Format a device ID with optional reference designator
 * Short format: "D0 (U1)" when ref exists, "D0" when not set
 */
export const formatDeviceId = (deviceId: string, ref?: string): string => {
  if (ref) {
    return `${deviceId} (${ref})`;
  }
  return deviceId;
};

/**
 * Format a full device identifier with type
 * Full format: "D0 (U1) Buffer" when ref exists, "D0 Buffer" when not set
 */
export const formatDeviceIdentifier = (deviceId: string, ref?: string, deviceType?: string): string => {
  const idPart = formatDeviceId(deviceId, ref);
  if (deviceType) {
    return `${idPart} ${deviceType}`;
  }
  return idPart;
};

/**
 * What a selection has in common, for a row of its summary: the one value
 * where all agree, else how many there are, counted by their own name.
 * "AND"; "Mixed (3 types)"; "Mixed (2 categories)".
 */
export const oneOrMixed = (values: readonly string[], noun: string, plural?: string): string =>
  values.length === 1 ? values[0] : `Mixed (${formatCount(values.length, noun, plural)})`;

/** A pin as a message names it: the device, a dot, the pin. "D1.Q", or "D1 (U3).Q" where the device has a reference. */
export const formatPin = (deviceId: string, pinName: string, ref?: string): string => `${formatDeviceId(deviceId, ref)}.${pinName}`;

/** A device's reference designator, read from its config; undefined where it has none. */
export const refOf = (device: { context: { config: ReadonlyMap<string, unknown> } } | undefined): string | undefined => {
  const ref = device?.context.config.get("ref");
  return typeof ref === "string" && ref !== "" ? ref : undefined;
};

/**
 * Why two pins of different widths cannot be wired together. One sentence for
 * the wire that is refused as it is drawn and for the one found when a
 * circuit is checked; `from` and `to` are pins as `formatPin` names them.
 */
export const busWidthMismatch = (from: string, fromWidth: number, to: string, toWidth: number): string =>
  `Bus width mismatch: ${from} (width ${fromWidth}) cannot connect to ${to} (width ${toWidth})`;

// ============================================================================
// Bus Signal Utilities
// ============================================================================

/**
 * Get a single-bit input value, throwing if the value is a bus
 * Use this in device compute functions when expecting a single-bit input
 */
export const getSingleInput = (
  input: Map<string, SignalValue>,
  pinName: string
): LogicValue => {
  const value = input.get(pinName);
  if (value !== undefined && isBusValue(value)) {
    throw new Error(`Pin "${pinName}" expected single-bit value but received bus`);
  }
  return value as LogicValue;
};

/**
 * Get a bus input value, wrapping single-bit if needed
 * Use this in device compute functions when expecting a bus input
 * If a single-bit value is provided, it's wrapped with the SINGLE_BIT_KEY
 */
export const getBusInput = (
  input: Map<string, SignalValue>,
  pinName: string
): BusValue => {
  const value = input.get(pinName);
  if (value === undefined) {
    return {};
  }
  if (isBusValue(value)) {
    return value;
  }
  // Wrap single-bit value in bus format
  return { [SINGLE_BIT_KEY]: value };
};

/**
 * Merge multiple bus values into a single bus value
 * Later values override earlier values for the same key
 */
export const mergeBusValues = (values: BusValue[]): BusValue => {
  const result: BusValue = {};
  for (const bus of values) {
    for (const [key, value] of Object.entries(bus)) {
      result[key] = value;
    }
  }
  return result;
};

/**
 * Get the display color for a bus value
 * - All HIGH: green
 * - All LOW: gray
 * - Mixed: purple
 * - Any invalid: yellow
 * - All unconnected: blue
 */
export const getBusSignalColor = (value: BusValue): string => {
  const signals = Object.values(value);
  if (signals.length === 0) return SIGNAL_COLORS.highZ;

  const hasInvalid = signals.some((s) => s === undefined);
  if (hasInvalid) return SIGNAL_COLORS.invalid;

  const hasHigh = signals.some((s) => s === true);
  const hasLow = signals.some((s) => s === false);
  const allHighZ = signals.every((s) => s === null);

  if (allHighZ) return SIGNAL_COLORS.highZ;
  if (hasHigh && hasLow) return "#a855f7"; // Purple for mixed
  if (hasHigh) return SIGNAL_COLORS.high;
  if (hasLow) return SIGNAL_COLORS.low;

  return SIGNAL_COLORS.highZ;
};

/**
 * Get the display color for a signal value (single-bit or bus)
 */
export const getSignalValueColor = (value: SignalValue): string => {
  if (isBusValue(value)) {
    return getBusSignalColor(value);
  }
  return getSignalColor(value);
};

/**
 * Format a bus value for display
 * Shows as hex for indexed buses, or list of signal states
 */
export const formatBusValue = (value: BusValue): string => {
  const entries = Object.entries(value);
  if (entries.length === 0) return "[]";

  // Check if all keys are numeric (indexed bus)
  const isIndexed = entries.every(([key]) => /^\d+$/.test(key));

  if (isIndexed) {
    // Sort by numeric key and convert to binary/hex
    const sorted = entries.sort(([a], [b]) => parseInt(a) - parseInt(b));
    let binary = "";
    let hasNonBoolean = false;

    for (const [, val] of sorted) {
      if (val === true) binary += "1";
      else if (val === false) binary += "0";
      else hasNonBoolean = true;
    }

    if (!hasNonBoolean && binary.length <= 16) {
      const decimal = parseInt(binary, 2);
      return `0x${decimal.toString(16).toUpperCase().padStart(Math.ceil(binary.length / 4), "0")}`;
    }
  }

  // Fall back to showing individual signals
  return entries.map(([key, val]) => `${key}:${formatLogicValue(val)}`).join(" ");
};

/**
 * Format a signal value for display (single-bit or bus)
 */
export const formatSignalValue = (value: SignalValue): string => {
  if (isBusValue(value)) {
    return formatBusValue(value);
  }
  return formatLogicValue(value);
};

/**
 * Check if two PinWidth specifications are compatible for connection
 * They are compatible if they have the same width
 */
export const arePinWidthsCompatible = (
  width1: PinWidth | undefined,
  width2: PinWidth | undefined
): boolean => {
  const w1 = width1 === undefined ? 1 : typeof width1 === "number" ? width1 : width1.length;
  const w2 = width2 === undefined ? 1 : typeof width2 === "number" ? width2 : width2.length;
  return w1 === w2;
};

/**
 * Apply inversion to a signal value
 * For single-bit: inverts the boolean
 * For bus: inverts each signal in the bus
 */
export const applySignalInversion = (value: SignalValue, inverted: boolean): SignalValue => {
  if (!inverted) return value;

  if (isBusValue(value)) {
    const result: BusValue = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = applyInversion(val, true);
    }
    return result;
  }

  return applyInversion(value, true);
};

/**
 * What is on the wire at an input pin, a bus included: the value the device
 * reads with the pin's inversion taken off again, which is its own inverse.
 * For a pin's stub, which is drawn on the wire's side of its bubble.
 * `getRawInput` is the same for a pin that is never a bus.
 */
export const getWireValue = (input: ReadonlyMap<string, SignalValue>, pinConfig: ReadonlyMap<string, PinConfigOptions>, pinName: string): SignalValue =>
  applySignalInversion(input.get(pinName), pinConfig.get(pinName)?.inverted ?? false);

/**
 * Apply open-collector behavior to a signal value
 * For single-bit: HIGH becomes HIGH-Z
 * For bus: applies to each signal
 */
export const applySignalOpenCollector = (value: SignalValue, openCollector: boolean): SignalValue => {
  if (!openCollector) return value;

  if (isBusValue(value)) {
    const result: BusValue = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = applyOpenCollector(val, true);
    }
    return result;
  }

  return applyOpenCollector(value, true);
};

/**
 * Combine what several drivers put on one scalar line.
 *
 * High-Z (null) drivers do not take part; with no driver the line is High-Z.
 * Any Invalid driver makes the line Invalid, as do two drivers that disagree;
 * drivers that agree give their common value.
 */
function resolveLogicDrivers(values: LogicValue[]): LogicValue {
  let resolved: LogicValue = null;
  for (const value of values) {
    if (value === null) continue;
    if (value === undefined) return undefined;
    if (resolved === null) {
      resolved = value;
      continue;
    }
    if (resolved !== value) return undefined;
  }
  return resolved;
}

/**
 * Combine what several drivers put on one net. Bus values resolve signal by
 * signal; see resolveLogicDrivers for the per-line rule.
 */
export function resolveDrivers(values: SignalValue[]): SignalValue {
  const buses = values.filter((value): value is BusValue => isBusValue(value));
  if (buses.length === 0) {
    return resolveLogicDrivers(values as LogicValue[]);
  }
  const result: BusValue = {};
  const keys = new Set<string>();
  for (const bus of buses) for (const key of Object.keys(bus)) keys.add(key);
  for (const key of keys) {
    // A line a bus does not carry is High-Z; a line it carries as Invalid is
    // Invalid, which `?? null` used to turn into High-Z as well.
    result[key] = resolveLogicDrivers(buses.map((bus) => (key in bus ? bus[key] : null)));
  }
  return result;
}

/**
 * Whether two signal values are the same: two levels alike, or two buses
 * with the same lines at the same levels. A bus's value is a new record at
 * every change, so `===` tells nothing about two of them.
 */
export function signalValuesEqual(a: SignalValue | undefined, b: SignalValue | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  if (!isBusValue(a) && !isBusValue(b)) return a === b;
  if (!isBusValue(a) || !isBusValue(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && a[key] === b[key]);
}

/**
 * What a bus pin that names its lines `to` reads of a bus value that came
 * from a pin naming them `from`.
 *
 * A bus is a record keyed by line name. Where both pins name the same lines,
 * in any order, the record is read as it is. Where they do not, it was read
 * as it is all the same: a splitter looking for D0 on a bus of A to D found
 * no line of that name, and every output of it was High-Z. The lines are
 * then taken by position, the first to the first. Lists of different length
 * are an error reported elsewhere, and the value is left alone.
 */
export function busLinesAs(value: SignalValue, from: PinWidth | undefined, to: PinWidth | undefined): SignalValue {
  if (from === to || !isBusValue(value)) return value;
  const carried = getPinSignalNames(from);
  const read = getPinSignalNames(to);
  if (carried.length !== read.length || carried.every((name) => read.includes(name))) return value;
  const renamed: BusValue = {};
  carried.forEach((name, place) => {
    // A line the value does not carry stays one it does not carry
    if (name in value) renamed[read[place]] = value[name];
  });
  return renamed;
}

/** True when a value drives nothing: null, or a bus whose every line is null. */
export function isHighZ(value: SignalValue): boolean {
  if (value === null) return true;
  if (isBusValue(value)) return Object.values(value).every((line) => line === null);
  return false;
}
