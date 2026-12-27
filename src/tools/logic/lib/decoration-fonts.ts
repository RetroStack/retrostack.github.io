/**
 * The faces a text decoration is set in: the Properties panel's list, and the
 * ones an agent's call may name.
 */

/** The three generic families first, then the named faces. */
export const FONT_FAMILIES = [
  "sans-serif",
  "serif",
  "monospace",
  "Arial, sans-serif",
  "Georgia, serif",
  "'Courier New', monospace",
  "'Times New Roman', serif",
  "Verdana, sans-serif",
] as const;

const LABELS: Record<(typeof FONT_FAMILIES)[number], string> = {
  "sans-serif": "Sans-serif",
  serif: "Serif",
  monospace: "Monospace",
  "Arial, sans-serif": "Arial",
  "Georgia, serif": "Georgia",
  "'Courier New', monospace": "Courier New",
  "'Times New Roman', serif": "Times New Roman",
  "Verdana, sans-serif": "Verdana",
};

/** The panel's list: each face under its name. */
export const FONT_FAMILY_OPTIONS: { value: string; label: string }[] = FONT_FAMILIES.map((value) => ({ value, label: LABELS[value] }));
