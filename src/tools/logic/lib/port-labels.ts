/**
 * The labels of a sheet's ports, which have to be the sheet's only ones: a
 * Truth Table Input's letter, and a Sheet Input's or Sheet Output's name.
 *
 * A label names a column of the truth table or of the sheet test, and a pin
 * of the device a sheet becomes when another sheet uses it. Two ports with
 * one label are one column and one pin. Every new port had its kind's
 * default (A, IN, OUT), and a copy had its original's, so a second one of a
 * kind was a duplicate from the moment it was placed.
 *
 * @module tools/logic/lib/port-labels
 */

import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId } from "@/tools/logic/lib/types";

/** The letters a Truth Table Input may have, in the order they are given out. */
const TRUTH_TABLE_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

/**
 * The kinds of port, by the set of labels each shares. A sheet's inputs and
 * outputs are the pins of one device, so they share one set.
 */
const LABEL_SETS: Record<string, string> = {
  TRUTH_TABLE_INPUT: "truth-table",
  SHEET_INPUT: "sheet",
  SHEET_OUTPUT: "sheet",
};

/**
 * A label for a port of this kind that none of `taken` is: its own where
 * that is free. A Truth Table Input gets the first letter free, and keeps
 * its own where all eight are taken. A sheet port's label is numbered: the
 * second IN is IN2, and beside D7 comes D8.
 */
export function ownLabel(type: string, label: string, taken: ReadonlySet<string>): string {
  if (!(type in LABEL_SETS) || !taken.has(label)) return label;
  if (type === "TRUTH_TABLE_INPUT") return TRUTH_TABLE_LETTERS.find((letter) => !taken.has(letter)) ?? label;

  // The number the label ends in, found from its end: a label is a file's to
  // give, and may be any length.
  let digitsAt = label.length;
  while (digitsAt > 0 && label.charCodeAt(digitsAt - 1) >= 0x30 && label.charCodeAt(digitsAt - 1) <= 0x39) digitsAt--;
  const number = Number(label.slice(digitsAt));
  // It is counted on from only where counting stays exact. Past that, adding
  // one changes nothing: the same label was tried for ever. Such a label is
  // numbered whole, as one with no number is.
  const counts = digitsAt < label.length && Number.isSafeInteger(number + taken.size + 1);
  const base = counts ? label.slice(0, digitsAt) : label;
  const first = counts ? number + 1 : 2;
  // Of one more label than are taken, one is free.
  for (let next = first; next <= first + taken.size; next++) {
    if (!taken.has(`${base}${next}`)) return `${base}${next}`;
  }
  return label;
}

/**
 * The label to give a device that has just been placed, pasted or
 * duplicated, where another port of its sheet has the one it came with.
 * Null where its label is its own, or it is no port.
 */
export function labelOfItsOwn(runtime: LogicRuntime, deviceId: DeviceId): string | null {
  const device = runtime.getDevice(deviceId);
  const set = device && LABEL_SETS[device.type];
  if (!device || !set) return null;
  const label = device.context.config.get("label");
  if (typeof label !== "string") return null;

  const taken = new Set<string>();
  for (const otherId of runtime.getAllDevices()) {
    const other = otherId === deviceId ? undefined : runtime.getDevice(otherId);
    const otherLabel = other && LABEL_SETS[other.type] === set ? other.context.config.get("label") : undefined;
    if (typeof otherLabel === "string") taken.add(otherLabel);
  }
  const own = ownLabel(device.type, label, taken);
  return own === label ? null : own;
}
