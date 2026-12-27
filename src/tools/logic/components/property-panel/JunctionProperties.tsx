"use client";

/**
 * Junction properties: where it is, and the wires that meet at it with what
 * is at each one's other end.
 */

import { memo } from "react";
import type { JunctionId } from "@/tools/logic/lib/types";
import { PropertySection } from "@/tools/logic/components/property-panel/PropertySection";
import { PropertyRow } from "@/tools/logic/components/property-panel/PropertyRow";
import { useSchematicDocument, useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { farEndLabel } from "@/tools/logic/lib/wire-ends";

export interface JunctionPropertiesProps {
  junctionId: JunctionId;
}

const styles = {
  empty: {
    padding: 16,
    color: "var(--text-muted)",
    fontSize: 13,
    textAlign: "center" as const,
  },
};

function JunctionPropertiesComponent({ junctionId }: JunctionPropertiesProps) {
  const { junctions, wires } = useSchematicDocument();
  const { runtime } = useSchematicRuntime();
  const junction = junctions.get(junctionId);

  if (!junction) {
    return <div style={styles.empty}>Junction not found</div>;
  }

  return (
    <>
      <PropertySection title="Junction">
        <PropertyRow label="ID" value={junctionId} />
        <PropertyRow label="Position" value={`${Math.round(junction.position.x)}, ${Math.round(junction.position.y)}`} />
        <PropertyRow label="Wires" value={String(junction.wireIds.length)} />
      </PropertySection>
      <PropertySection title="Connected Wires">
        {junction.wireIds.map((wireId) => {
          const wire = wires.get(wireId);
          // Each wire by its id, with what is at its other end
          return <PropertyRow key={wireId} label={wireId} value={wire ? farEndLabel(wire, junctionId, (deviceId) => runtime.getConfig<string>(deviceId, "ref")) : "Not found"} />;
        })}
      </PropertySection>
    </>
  );
}

export const JunctionProperties = memo(JunctionPropertiesComponent);
JunctionProperties.displayName = "JunctionProperties";
