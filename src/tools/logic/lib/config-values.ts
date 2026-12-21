/**
 * What a config field's control lets through.
 *
 * One place for everything that sets a device's config, the Properties
 * panel's rows and the agent's tools alike, so that neither can store a value
 * the other could not.
 *
 * @module tools/logic/lib/config-values
 */

import type { ConfigFieldMetadata } from "@/tools/logic/lib/devices/index";

/** A pin's or a bus signal's name: a letter or underscore, then letters, digits and underscores. */
export function isPinName(name: string): boolean {
  if (!name.trim()) return false;
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

/** A number as its field commits it: inside the field's range, and whole for an integer field. */
export function constrainNumber(value: number, field: Pick<ConfigFieldMetadata, "min" | "max"> | undefined, integer: boolean): number {
  let constrained = value;
  if (field?.min !== undefined) constrained = Math.max(constrained, field.min);
  if (field?.max !== undefined) constrained = Math.min(constrained, field.max);
  return integer ? Math.round(constrained) : constrained;
}
