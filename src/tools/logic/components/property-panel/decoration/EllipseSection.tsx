"use client";

import { NumberField } from "@/core/components/NumberField";
import { panelStyles, type DecorationPropertyChange } from "@/tools/logic/components/property-panel/decoration/panelParts";
import { PanelSection } from "@/tools/logic/components/property-panel/decoration/PanelSection";
import { arcEndFor, arcSpanPercent } from "@/tools/logic/lib/decoration-geometry";
import type { EllipseDecoration } from "@/tools/logic/lib/types";

/** Ellipse position section */
export function EllipseSection({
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
      <PanelSection title="Position & Size">
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Center X</span>
          <NumberField
            integer={false}
            value={decoration.center.x}
            onCommit={(value) =>
              onPropertyChange("center", { ...decoration.center, x: value })
            }
            style={panelStyles.input}
          />
        </label>
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Center Y</span>
          <NumberField
            integer={false}
            value={decoration.center.y}
            onCommit={(value) =>
              onPropertyChange("center", { ...decoration.center, y: value })
            }
            style={panelStyles.input}
          />
        </label>
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Radius X</span>
          <NumberField
            integer={false}
            value={decoration.radiusX}
            onCommit={(value) => onPropertyChange("radiusX", value)}
            min={10}
            style={panelStyles.input}
          />
        </label>
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Radius Y</span>
          <NumberField
            integer={false}
            value={decoration.radiusY}
            onCommit={(value) => onPropertyChange("radiusY", value)}
            min={10}
            style={panelStyles.input}
          />
        </label>
      </PanelSection>

      <PanelSection title="Arc">
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Fill %</span>
          <input
            type="range"
            // Named apart from its row, whose text ends in the figure the slider already says.
            aria-label="Fill %"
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
        </label>
        {isArc && (
          <>
            <label style={panelStyles.row}>
              <span style={panelStyles.label}>Start Angle</span>
              <NumberField
                integer={false}
                value={decoration.startAngle ?? 0}
                onCommit={(value) => onPropertyChange("startAngle", value)}
                min={0}
                max={360}
                style={panelStyles.input}
              />
            </label>
            <label style={panelStyles.row}>
              <span style={panelStyles.label}>End Angle</span>
              <NumberField
                integer={false}
                value={decoration.endAngle ?? 360}
                onCommit={(value) => onPropertyChange("endAngle", value)}
                min={0}
                max={360}
                style={panelStyles.input}
              />
            </label>
          </>
        )}
      </PanelSection>
    </>
  );
}
