"use client";

import { NumberField } from "@/core/components/NumberField";
import { panelStyles, type DecorationPropertyChange } from "@/tools/logic/components/property-panel/decoration/panelParts";
import { PanelSection } from "@/tools/logic/components/property-panel/decoration/PanelSection";
import type { BezierDecoration } from "@/tools/logic/lib/types";

/** Bezier properties section */
export function BezierSection({
  decoration,
  onPropertyChange,
}: {
  decoration: BezierDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  return (
    <>
      <PanelSection title="Start Point">
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.start.x}
            onCommit={(value) =>
              onPropertyChange("start", { ...decoration.start, x: value })
            }
            style={panelStyles.input}
          />
        </label>
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.start.y}
            onCommit={(value) =>
              onPropertyChange("start", { ...decoration.start, y: value })
            }
            style={panelStyles.input}
          />
        </label>
      </PanelSection>

      <PanelSection title="End Point">
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.end.x}
            onCommit={(value) =>
              onPropertyChange("end", { ...decoration.end, x: value })
            }
            style={panelStyles.input}
          />
        </label>
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.end.y}
            onCommit={(value) =>
              onPropertyChange("end", { ...decoration.end, y: value })
            }
            style={panelStyles.input}
          />
        </label>
      </PanelSection>

      <PanelSection title="Control Point 1">
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint1.x}
            onCommit={(value) =>
              onPropertyChange("controlPoint1", { ...decoration.controlPoint1, x: value })
            }
            style={panelStyles.input}
          />
        </label>
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint1.y}
            onCommit={(value) =>
              onPropertyChange("controlPoint1", { ...decoration.controlPoint1, y: value })
            }
            style={panelStyles.input}
          />
        </label>
      </PanelSection>

      <PanelSection title="Control Point 2">
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint2.x}
            onCommit={(value) =>
              onPropertyChange("controlPoint2", { ...decoration.controlPoint2, x: value })
            }
            style={panelStyles.input}
          />
        </label>
        <label style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint2.y}
            onCommit={(value) =>
              onPropertyChange("controlPoint2", { ...decoration.controlPoint2, y: value })
            }
            style={panelStyles.input}
          />
        </label>
      </PanelSection>
    </>
  );
}
