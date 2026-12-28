"use client";

import { useId, type ReactNode } from "react";
import { panelStyles } from "@/tools/logic/components/property-panel/decoration/panelParts";

/**
 * A titled section of a shape's properties.
 *
 * It is a group named by its title, which is what tells one field from
 * another of the same name: a curve has an X for each of its four points.
 */
export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <div style={panelStyles.section} role="group" aria-labelledby={titleId}>
      <div id={titleId} style={panelStyles.sectionTitle}>
        {title}
      </div>
      {children}
    </div>
  );
}
