"use client";

import { NumberField } from "@/core/components/NumberField";
import { panelStyles, type DecorationPropertyChange } from "@/tools/logic/components/property-panel/decoration/panelParts";
import { PanelSection } from "@/tools/logic/components/property-panel/decoration/PanelSection";
import type { LineDecoration } from "@/tools/logic/lib/types";

/** Line position section */
export function LineSection({
  decoration,
  onPropertyChange,
}: {
  decoration: LineDecoration;
  onPropertyChange: DecorationPropertyChange;
}) {
  return (
    <PanelSection title="Position">
      <label style={panelStyles.row}>
        <span style={panelStyles.label}>Start X</span>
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
        <span style={panelStyles.label}>Start Y</span>
        <NumberField
          integer={false}
          value={decoration.start.y}
          onCommit={(value) =>
            onPropertyChange("start", { ...decoration.start, y: value })
          }
          style={panelStyles.input}
        />
      </label>
      <label style={panelStyles.row}>
        <span style={panelStyles.label}>End X</span>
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
        <span style={panelStyles.label}>End Y</span>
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
  );
}
