/**
 * What the sections of a decoration's properties share: how a section reports
 * a change, the props every section takes, the panel's styles and the stroke
 * styles a line or a frame can have.
 */
import type { Decoration } from "@/tools/logic/lib/types";

/** The keys any decoration shape has, and the value type a given key carries on the shapes that have it. */
type DecorationKey = Decoration extends infer D ? (D extends unknown ? keyof D : never) : never;
type DecorationValue<K extends DecorationKey> = Decoration extends infer D
  ? D extends unknown
    ? K extends keyof D
      ? D[K]
      : never
    : never
  : never;
/** Change one property of the selected decoration, typed per key. */
export type DecorationPropertyChange = <K extends DecorationKey>(key: K, value: DecorationValue<K>) => void;

export interface DecorationPropertiesSectionProps<D extends Decoration> {
  decoration: D;
  onPropertyChange: DecorationPropertyChange;
}

/**
 * Ordered as a reader scans them — solid first, then increasingly broken up.
 * Sorted alphabetically these would read Dash-Dot, Dash-Dot-Dot, Dashed,
 * Dotted, Solid, which is why every list here asks to keep its order.
 */
export const STROKE_STYLE_OPTIONS = [
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" },
  { value: "dash-dot", label: "Dash-Dot" },
  { value: "dash-dot-dot", label: "Dash-Dot-Dot" },
];

/** A frame has no dash-dot-dot, so it gets its own list rather than a slice. */
export const BORDER_STYLE_OPTIONS = STROKE_STYLE_OPTIONS.slice(0, 4);

/** Panel styles */
export const panelStyles = {
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    marginBottom: 8,
  },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  label: {
    fontSize: 13,
    color: "var(--text-secondary)",
  },
  value: {
    fontSize: 13,
    color: "var(--text-primary)",
    fontFamily: "monospace",
  },
  input: {
    width: 80,
    padding: "4px 8px",
    fontSize: 13,
    fontFamily: "monospace",
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--border-default)",
    borderRadius: 4,
    color: "var(--text-primary)",
    outline: "none",
  },
  colorInput: {
    width: 32,
    height: 24,
    padding: 0,
    border: "1px solid var(--border-default)",
    borderRadius: 4,
    cursor: "pointer",
    backgroundColor: "transparent",
  },
  textArea: {
    width: "100%",
    padding: "8px",
    fontSize: 13,
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--border-default)",
    borderRadius: 4,
    color: "var(--text-primary)",
    outline: "none",
    resize: "vertical" as const,
    minHeight: 60,
    fontFamily: "inherit",
  },
  checkbox: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  button: {
    padding: "6px 12px",
    fontSize: 12,
    backgroundColor: "var(--border-default)",
    border: "none",
    borderRadius: 4,
    color: "var(--text-primary)",
    cursor: "pointer",
  },
};
