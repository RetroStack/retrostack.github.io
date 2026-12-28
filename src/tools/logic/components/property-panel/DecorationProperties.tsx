"use client";

/**
 * DecorationProperties Component
 *
 * Property panel for editing selected decoration properties.
 * Shows style options, position, and type-specific controls.
 */

import { memo, useCallback, type ComponentType } from "react";
import { NumberField } from "@/core/components/NumberField";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import type {
  DecorationId,
  Decoration,
  DecorationStyle,
  DecorationType,
  StrokeStyle,
  FillPattern,
} from "@/tools/logic/lib/types";
import { useSchematicDocument } from "@/tools/logic/lib/SchematicContext";
import { getDecorationGeometry, type DecorationOfType } from "@/tools/logic/lib/decoration-geometry";
import { BezierSection } from "@/tools/logic/components/property-panel/decoration/BezierSection";
import { CircleSection } from "@/tools/logic/components/property-panel/decoration/CircleSection";
import { EllipseSection } from "@/tools/logic/components/property-panel/decoration/EllipseSection";
import { ImageSection } from "@/tools/logic/components/property-panel/decoration/ImageSection";
import { LineSection } from "@/tools/logic/components/property-panel/decoration/LineSection";
import {
  panelStyles,
  STROKE_STYLE_OPTIONS,
  type DecorationPropertiesSectionProps,
  type DecorationPropertyChange,
} from "@/tools/logic/components/property-panel/decoration/panelParts";
import { PanelSection } from "@/tools/logic/components/property-panel/decoration/PanelSection";
import { RectangleSection } from "@/tools/logic/components/property-panel/decoration/RectangleSection";
import { TextSection } from "@/tools/logic/components/property-panel/decoration/TextSection";

const FILL_PATTERN_OPTIONS = [
  { value: "solid", label: "Solid" },
  { value: "diagonal-lines", label: "Diagonal Lines" },
  { value: "cross-hatch", label: "Cross Hatch" },
  { value: "horizontal-lines", label: "Horizontal Lines" },
  { value: "vertical-lines", label: "Vertical Lines" },
  { value: "dots", label: "Dots" },
];

export interface DecorationPropertiesProps {
  decorationId: DecorationId;
}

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
      <PanelSection title="Decoration">
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Type</span>
          <span style={panelStyles.value}>{geometry.label}</span>
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>ID</span>
          <span style={panelStyles.value}>{decorationId}</span>
        </div>
      </PanelSection>

      {/* Position / content section (type-specific) */}
      <PropertiesSection decoration={decoration} onPropertyChange={handlePropertyChange} />

      {/* Style section - only for non-text decorations */}
      {decoration.type !== "text" && (
        <PanelSection title="Style">
          <label style={panelStyles.row}>
            <span style={panelStyles.label}>Stroke Color</span>
            <input
              type="color"
              value={decoration.style.strokeColor}
              onChange={(e) => handleStyleChange("strokeColor", e.target.value)}
              style={panelStyles.colorInput}
            />
          </label>
          <label style={panelStyles.row}>
            <span style={panelStyles.label}>Stroke Width</span>
            <NumberField
              integer={false}
              value={decoration.style.strokeWidth}
              onCommit={(value) => handleStyleChange("strokeWidth", value)}
              // An image's stroke is a border about it, which 0 takes off.
              // The other shapes are their stroke, and keep at least 1.
              min={decoration.type === "image" ? 0 : 1}
              max={20}
              step={0.5}
              style={panelStyles.input}
            />
          </label>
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
                    aria-label="Fill Color"
                    value={decoration.style.fillColor || "#000000"}
                    onChange={(e) => handleStyleChange("fillColor", e.target.value)}
                    style={panelStyles.colorInput}
                  />
                  <button
                    style={panelStyles.button}
                    aria-label="No fill color"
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
          <label style={panelStyles.row}>
            <span style={panelStyles.label}>Opacity</span>
            <input
              type="range"
              value={decoration.style.opacity * 100}
              onChange={(e) => handleStyleChange("opacity", parseFloat(e.target.value) / 100)}
              min={10}
              max={100}
              style={{ width: 80 }}
            />
          </label>
        </PanelSection>
      )}

      {/* Opacity for text decorations (separate from Style section) */}
      {decoration.type === "text" && (
        <PanelSection title="Appearance">
          <label style={panelStyles.row}>
            <span style={panelStyles.label}>Opacity</span>
            <input
              type="range"
              value={decoration.style.opacity * 100}
              onChange={(e) => handleStyleChange("opacity", parseFloat(e.target.value) / 100)}
              min={10}
              max={100}
              style={{ width: 80 }}
            />
          </label>
        </PanelSection>
      )}

      {/* Transform section - rotation for all decorations */}
      <PanelSection title="Transform">
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Rotation</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <NumberField
              integer={false}
              value={decoration.rotation ?? 0}
              onCommit={(value) => {
                // No limits on the field: a turn past 360 or below 0 wraps round
                const normalized = ((value % 360) + 360) % 360;
                handlePropertyChange("rotation", normalized === 0 ? undefined : normalized);
              }}
              step={1}
              aria-label="Rotation"
              style={{ ...panelStyles.input, width: 60 }}
            />
            <span style={{ color: "var(--text-muted)", fontSize: 12 }}>°</span>
          </div>
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}></span>
          <input
            type="range"
            aria-label="Rotation"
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
      </PanelSection>

    </div>
  );
}

/** The type-specific section of the panel; keyed by type so a new decoration type cannot be forgotten. */
const PROPERTY_SECTIONS: { [T in DecorationType]: ComponentType<DecorationPropertiesSectionProps<DecorationOfType<T>>> } = {
  line: LineSection,
  rectangle: RectangleSection,
  circle: CircleSection,
  ellipse: EllipseSection,
  text: TextSection,
  bezier: BezierSection,
  image: ImageSection,
};

export const DecorationProperties = memo(DecorationPropertiesImpl);
DecorationProperties.displayName = "DecorationProperties";
