/**
 * Category display labels, in presentation order.
 *
 * Deliberately separate from catalog.ts: that module imports every data file,
 * so anything importing labels from it pulls the whole catalog into the
 * bundle. The list view needs the labels and the index, never the entries.
 *
 * @module resources/catalog/lib/categories
 */

import type { ComponentCategory } from "./types";

export const CATEGORY_LABELS: Array<{ category: ComponentCategory; label: string }> = [
  { category: "logic", label: "74LS Logic" },
  { category: "rom", label: "ROM & EPROM" },
  { category: "sram", label: "Static RAM" },
  { category: "dram", label: "Dynamic RAM" },
  { category: "cpu", label: "CPUs" },
  { category: "support", label: "Support Chips" },
];
