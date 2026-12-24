/**
 * What a config field's control lets through.
 *
 * One place for everything that sets a device's config, the Properties
 * panel's rows and the agent's tools alike, so that neither can store a value
 * the other could not.
 *
 * @module tools/logic/lib/config-values
 */

import type { ConfigFieldMetadata } from "@/tools/logic/lib/devices/device-definition";

/** A pin's or a bus signal's name: a letter or underscore, then letters, digits and underscores. */
export function isPinName(name: string): boolean {
  if (!name.trim()) return false;
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

/**
 * What is wrong with entry `index` of a list of signal names, or null.
 *
 * A device keys its pins and its bus lines by these names, so spelling is not
 * all there is to it. Two entries of one name are one pin: renaming D1 to D0
 * joined two of a Bus Maker's inputs. And an entry named as a pin the device
 * has of its own (`reserved` in the field's metadata) takes that pin's place:
 * a splitter line named BUS made its bus input an output. Names differ by
 * case, as pins do.
 */
export function nameProblemAt(names: readonly string[], index: number, field: Pick<ConfigFieldMetadata, "reserved"> | undefined): "not-a-name" | "reserved" | "duplicate" | null {
  const name = names[index];
  if (!isPinName(name)) return "not-a-name";
  if (field?.reserved?.includes(name)) return "reserved";
  return names.some((other, at) => at !== index && other === name) ? "duplicate" : null;
}

/**
 * `names` grown to `width` entries, each new line named D and its place, or
 * D and the next number that no line has: after D2 and D3, the third line was
 * a second D2.
 */
export function widenedSignalNames(names: readonly string[], width: number): string[] {
  const widened = [...names];
  for (let place = names.length; place < width; place += 1) {
    let number = place;
    while (widened.includes(`D${number}`)) number += 1;
    widened.push(`D${number}`);
  }
  return widened;
}

/** A number as its field commits it: inside the field's range, and whole for an integer field. */
export function constrainNumber(value: number, field: Pick<ConfigFieldMetadata, "min" | "max"> | undefined, integer: boolean): number {
  let constrained = value;
  if (field?.min !== undefined) constrained = Math.max(constrained, field.min);
  if (field?.max !== undefined) constrained = Math.min(constrained, field.max);
  return integer ? Math.round(constrained) : constrained;
}

/** A number field's kind and range in words: "a whole number from 1 to 8". */
export function numberRule(field: Pick<ConfigFieldMetadata, "min" | "max"> | undefined, integer: boolean): string {
  const kind = integer ? "a whole number" : "a number";
  if (field?.min !== undefined && field.max !== undefined) return `${kind} from ${field.min} to ${field.max}`;
  if (field?.min !== undefined) return `${kind} of ${field.min} or more`;
  if (field?.max !== undefined) return `${kind} of ${field.max} or less`;
  return kind;
}

/** A reference designator: one to three letters, then a number. A1, U1, IC0, LED12. */
const REF_PATTERN = /^[A-Z]{1,3}\d+$/;

/** What a reference is, to follow "ref is" or "A reference is". */
export const REF_SHAPE = "1-3 letters then a number, such as U1 or IC2";

/** The rule as the Properties panel shows it under its Ref field. */
export const REF_RULE = `A reference is ${REF_SHAPE}.`;

/** Whether `value` is a reference designator, in either case. */
export function isValidRef(value: unknown): boolean {
  return typeof value === "string" && REF_PATTERN.test(value.toUpperCase());
}

/** A reference as it is stored: in capitals. */
export function normalizeRef(value: string): string {
  return value.trim().toUpperCase();
}
