"use client";

/**
 * DecorationProperties Component
 *
 * Property panel for editing selected decoration properties.
 * Shows style options, position, and type-specific controls.
 */

import { memo, useCallback, type ComponentType } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import type {
  DecorationId,
  Decoration,
  DecorationStyle,
  DecorationType,
  LineDecoration,
  RectangleDecoration,
  CircleDecoration,
  EllipseDecoration,
  TextDecoration,
  BezierDecoration,
  ImageDecoration,
  StrokeStyle,
  FillPattern,
} from "@/tools/logic/lib/types";
import { useSchematicDocument, useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { notAnImageNotice, pictureTooLargeNotice } from "@/tools/logic/lib/notices";
import { MAX_FILE_INPUT_BYTES } from "@/core/agent/lib/files";
import { arcEndFor, arcSpanPercent, getDecorationGeometry, type DecorationOfType } from "@/tools/logic/lib/decoration-geometry";
import { ToggleSwitch } from "@/tools/logic/components/property-panel/ToggleSwitch";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";

/** SVG Icons for text alignment */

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
type DecorationPropertyChange = <K extends DecorationKey>(key: K, value: DecorationValue<K>) => void;

const AlignLeftIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <line x1="2" y1="3" x2="14" y2="3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="2" y1="7" x2="10" y2="7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="2" y1="11" x2="12" y2="11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const AlignCenterIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <line x1="2" y1="3" x2="14" y2="3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="4" y1="7" x2="12" y2="7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const AlignRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <line x1="2" y1="3" x2="14" y2="3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="6" y1="7" x2="14" y2="7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="4" y1="11" x2="14" y2="11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Alignment toggle button component */
/**
 * Ordered as a reader scans them — solid first, then increasingly broken up.
 * Sorted alphabetically these would read Dash-Dot, Dash-Dot-Dot, Dashed,
 * Dotted, Solid, which is why every list here asks to keep its order.
 */
const STROKE_STYLE_OPTIONS = [
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" },
  { value: "dash-dot", label: "Dash-Dot" },
  { value: "dash-dot-dot", label: "Dash-Dot-Dot" },
];

/** A frame has no dash-dot-dot, so it gets its own list rather than a slice. */
const BORDER_STYLE_OPTIONS = STROKE_STYLE_OPTIONS.slice(0, 4);

const FILL_PATTERN_OPTIONS = [
  { value: "solid", label: "Solid" },
  { value: "diagonal-lines", label: "Diagonal Lines" },
  { value: "cross-hatch", label: "Cross Hatch" },
  { value: "horizontal-lines", label: "Horizontal Lines" },
  { value: "vertical-lines", label: "Vertical Lines" },
  { value: "dots", label: "Dots" },
];

/** The three generic families first, then the named faces. */
const FONT_FAMILY_OPTIONS = [
  { value: "sans-serif", label: "Sans-serif" },
  { value: "serif", label: "Serif" },
  { value: "monospace", label: "Monospace" },
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "'Courier New', monospace", label: "Courier New" },
  { value: "'Times New Roman', serif", label: "Times New Roman" },
  { value: "Verdana, sans-serif", label: "Verdana" },
];

function AlignButton({
  icon,
  active,
  onClick,
  title,
}: {
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        width: 32,
        height: 28,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? "var(--retro-cyan)" : "var(--border-default)",
        color: active ? ON_FILL_COLOR : "var(--text-secondary)",
        border: "none",
        borderRadius: 4,
        cursor: "pointer",
      }}
    >
      {icon}
    </button>
  );
}

/** Text formatting button component (B, I, U, S) */
function FormatButton({
  label,
  active,
  onClick,
  title,
  fontWeight,
  fontStyle,
  textDecoration,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  title: string;
  fontWeight?: "bold" | "normal";
  fontStyle?: "italic" | "normal";
  textDecoration?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        width: 28,
        height: 28,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? "var(--retro-cyan)" : "var(--border-default)",
        color: active ? ON_FILL_COLOR : "var(--text-primary)",
        border: "none",
        borderRadius: 4,
        cursor: "pointer",
        fontSize: 14,
        fontWeight: fontWeight ?? "normal",
        fontStyle: fontStyle ?? "normal",
        textDecoration: textDecoration ?? "none",
        fontFamily: "serif",
      }}
    >
      {label}
    </button>
  );
}

export interface DecorationPropertiesProps {
  decorationId: DecorationId;
}

/** Panel styles */
const panelStyles = {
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

function DecorationPropertiesImpl({ decorationId }: DecorationPropertiesProps) {
  const { decorations, updateDecoration, updateDecorationStyle } = useSchematicDocument();

  const decoration = decorations.get(decorationId);

  const handleStyleChange = useCallback(
    (key: keyof DecorationStyle, value: string | number | undefined) => {
      updateDecorationStyle(decorationId, { [key]: value });
    },
    [decorationId, updateDecorationStyle]
  );

  const handlePropertyChange = useCallback<DecorationPropertyChange>(
    (key, value) => {
      updateDecoration(decorationId, { [key]: value } as Partial<Decoration>);
    },
    [decorationId, updateDecoration]
  );

  if (!decoration) {
    return <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Decoration not found</div>;
  }

  // Helper to get current stroke style from strokeStyle or strokeDasharray
  const getCurrentStrokeStyle = (): StrokeStyle => {
    if (decoration.style.strokeStyle) return decoration.style.strokeStyle;
    if (decoration.style.strokeDasharray) return "dashed";
    return "solid";
  };

  const geometry = getDecorationGeometry(decoration);
  const PropertiesSection = PROPERTY_SECTIONS[decoration.type] as ComponentType<DecorationPropertiesSectionProps<Decoration>>;

  return (
    <div>
      {/* Info section */}
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Decoration</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Type</span>
          <span style={panelStyles.value}>{geometry.label}</span>
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>ID</span>
          <span style={panelStyles.value}>{decorationId}</span>
        </div>
      </div>

      {/* Position / content section (type-specific) */}
      <PropertiesSection decoration={decoration} onPropertyChange={handlePropertyChange} />

      {/* Style section - only for non-text decorations */}
      {decoration.type !== "text" && (
        <div style={panelStyles.section}>
          <div style={panelStyles.sectionTitle}>Style</div>
          <div style={panelStyles.row}>
            <span style={panelStyles.label}>Stroke Color</span>
            <input
              type="color"
              value={decoration.style.strokeColor}
              onChange={(e) => handleStyleChange("strokeColor", e.target.value)}
              style={panelStyles.colorInput}
            />
          </div>
          <div style={panelStyles.row}>
            <span style={panelStyles.label}>Stroke Width</span>
            <input
              type="number"
              value={decoration.style.strokeWidth}
              onChange={(e) => handleStyleChange("strokeWidth", parseFloat(e.target.value) || 1)}
              min={1}
              max={20}
              step={0.5}
              style={panelStyles.input}
            />
          </div>
          <div style={panelStyles.row}>
            <span style={panelStyles.label}>Line Style</span>
            <SingleSelectDropdown
              value={getCurrentStrokeStyle()}
              onChange={(value) => {
                updateDecorationStyle(decorationId, {
                  strokeStyle: value as StrokeStyle,
                  strokeDasharray: undefined,
                });
              }}
              options={STROKE_STYLE_OPTIONS}
              preserveOrder
              ariaLabel="Line style"
              className="w-[120px]"
            />
          </div>
          {geometry.fillable && (
            <>
              <div style={panelStyles.row}>
                <span style={panelStyles.label}>Fill Color</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="color"
                    value={decoration.style.fillColor || "#000000"}
                    onChange={(e) => handleStyleChange("fillColor", e.target.value)}
                    style={panelStyles.colorInput}
                  />
                  <button
                    style={panelStyles.button}
                    onClick={() => handleStyleChange("fillColor", undefined)}
                  >
                    None
                  </button>
                </div>
              </div>
              {decoration.style.fillColor && (
                <div style={panelStyles.row}>
                  <span style={panelStyles.label}>Fill Pattern</span>
                  <SingleSelectDropdown
                    value={decoration.style.fillPattern ?? "solid"}
                    onChange={(value) => handleStyleChange("fillPattern", value as FillPattern)}
                    options={FILL_PATTERN_OPTIONS}
                    preserveOrder
                    ariaLabel="Fill pattern"
                    className="w-[140px]"
                  />
                </div>
              )}
            </>
          )}
          <div style={panelStyles.row}>
            <span style={panelStyles.label}>Opacity</span>
            <input
              type="range"
              value={decoration.style.opacity * 100}
              onChange={(e) => handleStyleChange("opacity", parseFloat(e.target.value) / 100)}
              min={10}
              max={100}
              style={{ width: 80 }}
            />
          </div>
        </div>
      )}

      {/* Opacity for text decorations (separate from Style section) */}
      {decoration.type === "text" && (
        <div style={panelStyles.section}>
          <div style={panelStyles.sectionTitle}>Appearance</div>
          <div style={panelStyles.row}>
            <span style={panelStyles.label}>Opacity</span>
            <input
              type="range"
              value={decoration.style.opacity * 100}
              onChange={(e) => handleStyleChange("opacity", parseFloat(e.target.value) / 100)}
              min={10}
              max={100}
              style={{ width: 80 }}
            />
          </div>
        </div>
      )}

      {/* Transform section - rotation for all decorations */}
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Transform</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Rotation</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="number"
              value={decoration.rotation ?? 0}
              onChange={(e) => {
                const value = parseFloat(e.target.value) || 0;
                // Normalize to 0-360 range
                const normalized = ((value % 360) + 360) % 360;
                handlePropertyChange("rotation", normalized === 0 ? undefined : normalized);
              }}
              min={0}
              max={360}
              step={1}
              style={{ ...panelStyles.input, width: 60 }}
            />
            <span style={{ color: "var(--text-muted)", fontSize: 12 }}>°</span>
          </div>
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}></span>
          <input
            type="range"
            value={decoration.rotation ?? 0}
            onChange={(e) => {
              const value = parseFloat(e.target.value);
              handlePropertyChange("rotation", value === 0 ? undefined : value);
            }}
            min={0}
            max={360}
            step={15}
            style={{ width: 120 }}
          />
        </div>
      </div>

    </div>
  );
}

/** Line position section */
function LinePositionSection({
  decoration,
  onPropertyChange,
}: {
  decoration: LineDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  return (
    <div style={panelStyles.section}>
      <div style={panelStyles.sectionTitle}>Position</div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Start X</span>
        <input
          type="number"
          value={decoration.start.x}
          onChange={(e) =>
            onPropertyChange("start", { ...decoration.start, x: parseFloat(e.target.value) || 0 })
          }
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Start Y</span>
        <input
          type="number"
          value={decoration.start.y}
          onChange={(e) =>
            onPropertyChange("start", { ...decoration.start, y: parseFloat(e.target.value) || 0 })
          }
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>End X</span>
        <input
          type="number"
          value={decoration.end.x}
          onChange={(e) =>
            onPropertyChange("end", { ...decoration.end, x: parseFloat(e.target.value) || 0 })
          }
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>End Y</span>
        <input
          type="number"
          value={decoration.end.y}
          onChange={(e) =>
            onPropertyChange("end", { ...decoration.end, y: parseFloat(e.target.value) || 0 })
          }
          style={panelStyles.input}
        />
      </div>
    </div>
  );
}

/** Rectangle position section */
function RectanglePositionSection({
  decoration,
  onPropertyChange,
}: {
  decoration: RectangleDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  return (
    <div style={panelStyles.section}>
      <div style={panelStyles.sectionTitle}>Position & Size</div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>X</span>
        <input
          type="number"
          value={decoration.position.x}
          onChange={(e) =>
            onPropertyChange("position", {
              ...decoration.position,
              x: parseFloat(e.target.value) || 0,
            })
          }
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Y</span>
        <input
          type="number"
          value={decoration.position.y}
          onChange={(e) =>
            onPropertyChange("position", {
              ...decoration.position,
              y: parseFloat(e.target.value) || 0,
            })
          }
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Width</span>
        <input
          type="number"
          value={decoration.width}
          onChange={(e) => onPropertyChange("width", Math.max(10, parseFloat(e.target.value) || 10))}
          min={10}
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Height</span>
        <input
          type="number"
          value={decoration.height}
          onChange={(e) => onPropertyChange("height", Math.max(10, parseFloat(e.target.value) || 10))}
          min={10}
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Corner Radius</span>
        <input
          type="number"
          value={decoration.cornerRadius ?? 0}
          onChange={(e) => onPropertyChange("cornerRadius", Math.max(0, parseFloat(e.target.value) || 0))}
          min={0}
          style={panelStyles.input}
        />
      </div>
    </div>
  );
}

/** Circle position section */
function CirclePositionSection({
  decoration,
  onPropertyChange,
}: {
  decoration: CircleDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  const isArc = decoration.startAngle !== undefined && decoration.endAngle !== undefined;
  const arcPercentage = isArc ? arcSpanPercent(decoration.startAngle!, decoration.endAngle!) : 100;

  return (
    <>
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Position & Size</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Center X</span>
          <input
            type="number"
            value={decoration.center.x}
            onChange={(e) =>
              onPropertyChange("center", { ...decoration.center, x: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Center Y</span>
          <input
            type="number"
            value={decoration.center.y}
            onChange={(e) =>
              onPropertyChange("center", { ...decoration.center, y: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Radius</span>
          <input
            type="number"
            value={decoration.radius}
            onChange={(e) => onPropertyChange("radius", Math.max(10, parseFloat(e.target.value) || 10))}
            min={10}
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Arc</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Fill %</span>
          <input
            type="range"
            value={arcPercentage}
            onChange={(e) => {
              const pct = parseInt(e.target.value);
              if (pct >= 100) {
                onPropertyChange("startAngle", undefined);
                onPropertyChange("endAngle", undefined);
              } else {
                // From where the arc starts: it was sent back to 0 at the slider's first move
                const start = decoration.startAngle ?? 0;
                onPropertyChange("startAngle", start);
                onPropertyChange("endAngle", arcEndFor(start, pct));
              }
            }}
            min={5}
            max={100}
            style={{ width: 80 }}
          />
          <span style={panelStyles.value}>{arcPercentage}%</span>
        </div>
        {isArc && (
          <>
            <div style={panelStyles.row}>
              <span style={panelStyles.label}>Start Angle</span>
              <input
                type="number"
                value={decoration.startAngle ?? 0}
                onChange={(e) => onPropertyChange("startAngle", parseFloat(e.target.value) || 0)}
                min={0}
                max={360}
                style={panelStyles.input}
              />
            </div>
            <div style={panelStyles.row}>
              <span style={panelStyles.label}>End Angle</span>
              <input
                type="number"
                value={decoration.endAngle ?? 360}
                onChange={(e) => onPropertyChange("endAngle", parseFloat(e.target.value) || 360)}
                min={0}
                max={360}
                style={panelStyles.input}
              />
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** Ellipse position section */
function EllipsePositionSection({
  decoration,
  onPropertyChange,
}: {
  decoration: EllipseDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  const isArc = decoration.startAngle !== undefined && decoration.endAngle !== undefined;
  const arcPercentage = isArc ? arcSpanPercent(decoration.startAngle!, decoration.endAngle!) : 100;

  return (
    <>
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Position & Size</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Center X</span>
          <input
            type="number"
            value={decoration.center.x}
            onChange={(e) =>
              onPropertyChange("center", { ...decoration.center, x: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Center Y</span>
          <input
            type="number"
            value={decoration.center.y}
            onChange={(e) =>
              onPropertyChange("center", { ...decoration.center, y: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Radius X</span>
          <input
            type="number"
            value={decoration.radiusX}
            onChange={(e) => onPropertyChange("radiusX", Math.max(10, parseFloat(e.target.value) || 10))}
            min={10}
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Radius Y</span>
          <input
            type="number"
            value={decoration.radiusY}
            onChange={(e) => onPropertyChange("radiusY", Math.max(10, parseFloat(e.target.value) || 10))}
            min={10}
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Arc</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Fill %</span>
          <input
            type="range"
            value={arcPercentage}
            onChange={(e) => {
              const pct = parseInt(e.target.value);
              if (pct >= 100) {
                onPropertyChange("startAngle", undefined);
                onPropertyChange("endAngle", undefined);
              } else {
                // From where the arc starts: it was sent back to 0 at the slider's first move
                const start = decoration.startAngle ?? 0;
                onPropertyChange("startAngle", start);
                onPropertyChange("endAngle", arcEndFor(start, pct));
              }
            }}
            min={5}
            max={100}
            style={{ width: 80 }}
          />
          <span style={panelStyles.value}>{arcPercentage}%</span>
        </div>
        {isArc && (
          <>
            <div style={panelStyles.row}>
              <span style={panelStyles.label}>Start Angle</span>
              <input
                type="number"
                value={decoration.startAngle ?? 0}
                onChange={(e) => onPropertyChange("startAngle", parseFloat(e.target.value) || 0)}
                min={0}
                max={360}
                style={panelStyles.input}
              />
            </div>
            <div style={panelStyles.row}>
              <span style={panelStyles.label}>End Angle</span>
              <input
                type="number"
                value={decoration.endAngle ?? 360}
                onChange={(e) => onPropertyChange("endAngle", parseFloat(e.target.value) || 360)}
                min={0}
                max={360}
                style={panelStyles.input}
              />
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** Text properties section */
function TextPropertiesSection({
  decoration,
  onPropertyChange,
}: {
  decoration: TextDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  // Helper to toggle text decoration values
  const toggleTextDecoration = (type: "underline" | "line-through") => {
    const current = decoration.textDecoration ?? "none";
    const hasUnderline = current.includes("underline");
    const hasStrikethrough = current.includes("line-through");

    let newUnderline = hasUnderline;
    let newStrikethrough = hasStrikethrough;

    if (type === "underline") {
      newUnderline = !hasUnderline;
    } else {
      newStrikethrough = !hasStrikethrough;
    }

    if (!newUnderline && !newStrikethrough) {
      onPropertyChange("textDecoration", "none");
    } else if (newUnderline && newStrikethrough) {
      onPropertyChange("textDecoration", "underline line-through");
    } else if (newUnderline) {
      onPropertyChange("textDecoration", "underline");
    } else {
      onPropertyChange("textDecoration", "line-through");
    }
  };

  const hasUnderline = (decoration.textDecoration ?? "none").includes("underline");
  const hasStrikethrough = (decoration.textDecoration ?? "none").includes("line-through");

  return (
    <>
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Position</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <input
            type="number"
            value={decoration.position.x}
            onChange={(e) =>
              onPropertyChange("position", {
                ...decoration.position,
                x: parseFloat(e.target.value) || 0,
              })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <input
            type="number"
            value={decoration.position.y}
            onChange={(e) =>
              onPropertyChange("position", {
                ...decoration.position,
                y: parseFloat(e.target.value) || 0,
              })
            }
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Text</div>
        <textarea
          value={decoration.text}
          onChange={(e) => onPropertyChange("text", e.target.value)}
          style={panelStyles.textArea}
        />
        <div style={{ ...panelStyles.row, marginTop: 8 }}>
          <span style={panelStyles.label}>Font Size</span>
          <input
            type="number"
            value={decoration.fontSize}
            onChange={(e) => onPropertyChange("fontSize", Math.max(8, parseFloat(e.target.value) || 14))}
            min={8}
            max={72}
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Font</span>
          <SingleSelectDropdown
            value={decoration.fontFamily}
            onChange={(value) => onPropertyChange("fontFamily", value)}
            options={FONT_FAMILY_OPTIONS}
            preserveOrder
            ariaLabel="Font"
            className="w-[150px]"
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Format</span>
          <div style={{ display: "flex", gap: 4 }}>
            <FormatButton
              label="B"
              active={decoration.fontWeight === "bold"}
              onClick={() => onPropertyChange("fontWeight", decoration.fontWeight === "bold" ? "normal" : "bold")}
              title="Bold"
              fontWeight="bold"
            />
            <FormatButton
              label="I"
              active={decoration.fontStyle === "italic"}
              onClick={() => onPropertyChange("fontStyle", decoration.fontStyle === "italic" ? "normal" : "italic")}
              title="Italic"
              fontStyle="italic"
            />
            <FormatButton
              label="U"
              active={hasUnderline}
              onClick={() => toggleTextDecoration("underline")}
              title="Underline"
              textDecoration="underline"
            />
            <FormatButton
              label="S"
              active={hasStrikethrough}
              onClick={() => toggleTextDecoration("line-through")}
              title="Strikethrough"
              textDecoration="line-through"
            />
          </div>
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Alignment</span>
          <div style={{ display: "flex", gap: 4 }}>
            <AlignButton
              icon={<AlignLeftIcon />}
              active={decoration.textAnchor === "start" || !decoration.textAnchor}
              onClick={() => onPropertyChange("textAnchor", "start")}
              title="Align Left"
            />
            <AlignButton
              icon={<AlignCenterIcon />}
              active={decoration.textAnchor === "middle"}
              onClick={() => onPropertyChange("textAnchor", "middle")}
              title="Align Center"
            />
            <AlignButton
              icon={<AlignRightIcon />}
              active={decoration.textAnchor === "end"}
              onClick={() => onPropertyChange("textAnchor", "end")}
              title="Align Right"
            />
          </div>
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Colors</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Text Color</span>
          <input
            type="color"
            value={decoration.textColor ?? decoration.style.strokeColor}
            onChange={(e) => onPropertyChange("textColor", e.target.value)}
            style={panelStyles.colorInput}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Background</span>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type="color"
              value={decoration.backgroundColor ?? "#000000"}
              onChange={(e) => onPropertyChange("backgroundColor", e.target.value)}
              style={panelStyles.colorInput}
            />
            <button
              style={panelStyles.button}
              onClick={() => onPropertyChange("backgroundColor", undefined)}
            >
              None
            </button>
          </div>
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Border</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Border Color</span>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type="color"
              value={decoration.borderColor ?? "#000000"}
              onChange={(e) => onPropertyChange("borderColor", e.target.value)}
              style={panelStyles.colorInput}
            />
            <button
              style={panelStyles.button}
              onClick={() => {
                onPropertyChange("borderColor", undefined);
                onPropertyChange("borderWidth", undefined);
              }}
            >
              None
            </button>
          </div>
        </div>
        {decoration.borderColor && (
          <>
            <div style={panelStyles.row}>
              <span style={panelStyles.label}>Border Width</span>
              <input
                type="number"
                value={decoration.borderWidth ?? 1}
                onChange={(e) => onPropertyChange("borderWidth", Math.max(1, parseFloat(e.target.value) || 1))}
                min={1}
                max={10}
                style={panelStyles.input}
              />
            </div>
            <div style={panelStyles.row}>
              <span style={panelStyles.label}>Border Style</span>
              <SingleSelectDropdown
                value={decoration.borderStyle ?? "solid"}
                onChange={(value) => onPropertyChange("borderStyle", value as StrokeStyle)}
                options={BORDER_STYLE_OPTIONS}
                preserveOrder
                ariaLabel="Border style"
                className="w-[120px]"
              />
            </div>
            <div style={panelStyles.row}>
              <span style={panelStyles.label}>Padding</span>
              <input
                type="number"
                value={decoration.padding ?? 4}
                onChange={(e) => onPropertyChange("padding", Math.max(0, parseFloat(e.target.value) || 0))}
                min={0}
                max={50}
                style={panelStyles.input}
              />
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** Bezier properties section */
function BezierPropertiesSection({
  decoration,
  onPropertyChange,
}: {
  decoration: BezierDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  return (
    <>
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Start Point</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <input
            type="number"
            value={decoration.start.x}
            onChange={(e) =>
              onPropertyChange("start", { ...decoration.start, x: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <input
            type="number"
            value={decoration.start.y}
            onChange={(e) =>
              onPropertyChange("start", { ...decoration.start, y: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>End Point</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <input
            type="number"
            value={decoration.end.x}
            onChange={(e) =>
              onPropertyChange("end", { ...decoration.end, x: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <input
            type="number"
            value={decoration.end.y}
            onChange={(e) =>
              onPropertyChange("end", { ...decoration.end, y: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Control Point 1</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <input
            type="number"
            value={decoration.controlPoint1.x}
            onChange={(e) =>
              onPropertyChange("controlPoint1", { ...decoration.controlPoint1, x: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <input
            type="number"
            value={decoration.controlPoint1.y}
            onChange={(e) =>
              onPropertyChange("controlPoint1", { ...decoration.controlPoint1, y: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Control Point 2</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <input
            type="number"
            value={decoration.controlPoint2.x}
            onChange={(e) =>
              onPropertyChange("controlPoint2", { ...decoration.controlPoint2, x: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <input
            type="number"
            value={decoration.controlPoint2.y}
            onChange={(e) =>
              onPropertyChange("controlPoint2", { ...decoration.controlPoint2, y: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
      </div>
    </>
  );
}

/** Image properties section */
function ImagePropertiesSection({
  decoration,
  onPropertyChange,
}: {
  decoration: ImageDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  const { showNotice } = useSchematicFile();
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // `accept` only suggests: a file dropped on the input, or picked with the
    // picker set to all files, is read like any other. One that is no image
    // became the frame's picture, drew as a broken one, and was dropped
    // without a word the next time the sheet was read back.
    if (!file.type.startsWith("image/")) {
      showNotice(notAnImageNotice(file.name));
      e.target.value = "";
      return;
    }

    // The picture is kept in the sheet's file as text, a third longer than
    // it is. An agent's call may bring 16 MB; the panel took any size.
    if (file.size > MAX_FILE_INPUT_BYTES) {
      showNotice(pictureTooLargeNotice(file.name, file.size, MAX_FILE_INPUT_BYTES));
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const imageData = event.target?.result as string;
      onPropertyChange("imageData", imageData);
      onPropertyChange("filename", file.name);
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Image</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Upload</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            style={{ width: 100, fontSize: 11 }}
          />
        </div>
        {decoration.filename && (
          <div style={panelStyles.row}>
            <span style={panelStyles.label}>File</span>
            <span style={{ ...panelStyles.value, fontSize: 11, maxWidth: 80, overflow: "hidden", textOverflow: "ellipsis" }}>
              {decoration.filename}
            </span>
          </div>
        )}
        {!decoration.imageData && (
          <div style={{ color: "var(--status-warn)", fontSize: 11, marginTop: 8 }}>
            No image selected. Please upload an image.
          </div>
        )}
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Position & Size</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <input
            type="number"
            value={decoration.position.x}
            onChange={(e) =>
              onPropertyChange("position", { ...decoration.position, x: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <input
            type="number"
            value={decoration.position.y}
            onChange={(e) =>
              onPropertyChange("position", { ...decoration.position, y: parseFloat(e.target.value) || 0 })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Width</span>
          <input
            type="number"
            value={decoration.width}
            onChange={(e) => onPropertyChange("width", Math.max(20, parseFloat(e.target.value) || 50))}
            min={20}
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Height</span>
          <input
            type="number"
            value={decoration.height}
            onChange={(e) => onPropertyChange("height", Math.max(20, parseFloat(e.target.value) || 50))}
            min={20}
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Options</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Keep Aspect</span>
          <ToggleSwitch
            checked={decoration.preserveAspectRatio !== false}
            onChange={(checked) => onPropertyChange("preserveAspectRatio", checked)}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Border Radius</span>
          <input
            type="number"
            value={decoration.borderRadius ?? 0}
            onChange={(e) => onPropertyChange("borderRadius", Math.max(0, parseFloat(e.target.value) || 0))}
            min={0}
            style={panelStyles.input}
          />
        </div>
      </div>
    </>
  );
}

interface DecorationPropertiesSectionProps<D extends Decoration> {
  decoration: D;
  onPropertyChange: DecorationPropertyChange;
}

/** The type-specific section of the panel; keyed by type so a new decoration type cannot be forgotten. */
const PROPERTY_SECTIONS: { [T in DecorationType]: ComponentType<DecorationPropertiesSectionProps<DecorationOfType<T>>> } = {
  line: LinePositionSection,
  rectangle: RectanglePositionSection,
  circle: CirclePositionSection,
  ellipse: EllipsePositionSection,
  text: TextPropertiesSection,
  bezier: BezierPropertiesSection,
  image: ImagePropertiesSection,
};

export const DecorationProperties = memo(DecorationPropertiesImpl);
DecorationProperties.displayName = "DecorationProperties";
