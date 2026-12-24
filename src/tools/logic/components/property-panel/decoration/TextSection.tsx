"use client";

import { NumberField } from "@/core/components/NumberField";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { BORDER_STYLE_OPTIONS, panelStyles, type DecorationPropertyChange } from "@/tools/logic/components/property-panel/decoration/panelParts";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import type { StrokeStyle, TextDecoration } from "@/tools/logic/lib/types";

/** SVG Icons for text alignment */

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

/** Alignment toggle button component */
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

/** Text properties section */
export function TextSection({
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
          <NumberField
            integer={false}
            value={decoration.position.x}
            onCommit={(value) =>
              onPropertyChange("position", {
                ...decoration.position,
                x: value,
              })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.position.y}
            onCommit={(value) =>
              onPropertyChange("position", {
                ...decoration.position,
                y: value,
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
          <NumberField
            integer={false}
            value={decoration.fontSize}
            onCommit={(value) => onPropertyChange("fontSize", value)}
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
              <NumberField
                integer={false}
                value={decoration.borderWidth ?? 1}
                onCommit={(value) => onPropertyChange("borderWidth", value)}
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
              <NumberField
                integer={false}
                value={decoration.padding ?? 4}
                onCommit={(value) => onPropertyChange("padding", value)}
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
