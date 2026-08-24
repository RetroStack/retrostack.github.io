/**
 * The assembled component catalog.
 *
 * Joins the generated per-category data files into the single list the views
 * consume, with slug lookup and the replacement index built once at module
 * load. Not a barrel: this module owns the assembly and the derived indexes.
 *
 * @module resources/catalog/lib/catalog
 */

import { LOGIC_COMPONENTS } from "./data/logic";
import { ROM_COMPONENTS } from "./data/rom";
import { SRAM_COMPONENTS } from "./data/sram";
import { DRAM_COMPONENTS } from "./data/dram";
import { CPU_COMPONENTS } from "./data/cpu";
import { SUPPORT_COMPONENTS } from "./data/support";
import { buildReplacementIndex } from "./replacements";
import type { ComponentCategory, ComponentEntry } from "./types";

/** Every catalog entry, in category order. */
export const ALL_COMPONENTS: ComponentEntry[] = [
  ...LOGIC_COMPONENTS,
  ...ROM_COMPONENTS,
  ...SRAM_COMPONENTS,
  ...DRAM_COMPONENTS,
  ...CPU_COMPONENTS,
  ...SUPPORT_COMPONENTS,
];

/** Display labels for the categories, in presentation order. */
export const CATEGORY_LABELS: Array<{ category: ComponentCategory; label: string }> = [
  { category: "logic", label: "74LS Logic" },
  { category: "rom", label: "ROM & EPROM" },
  { category: "sram", label: "Static RAM" },
  { category: "dram", label: "Dynamic RAM" },
  { category: "cpu", label: "CPUs" },
  { category: "support", label: "Support Chips" },
];

const BY_SLUG = new Map(ALL_COMPONENTS.map((entry) => [entry.slug, entry]));

/** The index resolveReplacements uses - slug, id and part-number keyed. */
export const REPLACEMENT_INDEX = buildReplacementIndex(ALL_COMPONENTS);

export function getComponentBySlug(slug: string): ComponentEntry | undefined {
  return BY_SLUG.get(slug);
}

export function listComponentSlugs(): string[] {
  return ALL_COMPONENTS.map((entry) => entry.slug);
}
