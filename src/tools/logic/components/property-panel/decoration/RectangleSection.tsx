"use client";

import { NumberField } from "@/core/components/NumberField";
import { panelStyles, type DecorationPropertyChange } from "@/tools/logic/components/property-panel/decoration/panelParts";
import type { RectangleDecoration } from "@/tools/logic/lib/types";

/** Rectangle position section */
export function RectangleSection({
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
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Width</span>
        <NumberField
          integer={false}
          value={decoration.width}
          onCommit={(value) => onPropertyChange("width", value)}
          min={10}
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Height</span>
        <NumberField
          integer={false}
          value={decoration.height}
          onCommit={(value) => onPropertyChange("height", value)}
          min={10}
          style={panelStyles.input}
        />
      </div>
      <div style={panelStyles.row}>
        <span style={panelStyles.label}>Corner Radius</span>
        <NumberField
          integer={false}
          value={decoration.cornerRadius ?? 0}
          onCommit={(value) => onPropertyChange("cornerRadius", value)}
          min={0}
          style={panelStyles.input}
        />
      </div>
    </div>
  );
}
