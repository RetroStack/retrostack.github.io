"use client";

import { NumberField } from "@/core/components/NumberField";
import { panelStyles, type DecorationPropertyChange } from "@/tools/logic/components/property-panel/decoration/panelParts";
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
      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Start Point</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.start.x}
            onCommit={(value) =>
              onPropertyChange("start", { ...decoration.start, x: value })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.start.y}
            onCommit={(value) =>
              onPropertyChange("start", { ...decoration.start, y: value })
            }
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>End Point</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.end.x}
            onCommit={(value) =>
              onPropertyChange("end", { ...decoration.end, x: value })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.end.y}
            onCommit={(value) =>
              onPropertyChange("end", { ...decoration.end, y: value })
            }
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Control Point 1</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint1.x}
            onCommit={(value) =>
              onPropertyChange("controlPoint1", { ...decoration.controlPoint1, x: value })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint1.y}
            onCommit={(value) =>
              onPropertyChange("controlPoint1", { ...decoration.controlPoint1, y: value })
            }
            style={panelStyles.input}
          />
        </div>
      </div>

      <div style={panelStyles.section}>
        <div style={panelStyles.sectionTitle}>Control Point 2</div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>X</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint2.x}
            onCommit={(value) =>
              onPropertyChange("controlPoint2", { ...decoration.controlPoint2, x: value })
            }
            style={panelStyles.input}
          />
        </div>
        <div style={panelStyles.row}>
          <span style={panelStyles.label}>Y</span>
          <NumberField
            integer={false}
            value={decoration.controlPoint2.y}
            onCommit={(value) =>
              onPropertyChange("controlPoint2", { ...decoration.controlPoint2, y: value })
            }
            style={panelStyles.input}
          />
        </div>
      </div>
    </>
  );
}
