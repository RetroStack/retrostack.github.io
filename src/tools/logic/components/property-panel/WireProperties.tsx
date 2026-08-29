"use client";

/**
 * Wire properties section
 */

import { memo } from "react";
import type { WireId, WireSegment, DeviceId } from "@/tools/logic/lib/types";
import { PropertySection } from "@/tools/logic/components/property-panel/PropertySection";
import { PropertyRow } from "@/tools/logic/components/property-panel/PropertyRow";
import { useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { formatDeviceId } from "@/tools/logic/lib/utils";

export interface WirePropertiesProps {
  wireId: WireId;
  wires: Map<WireId, WireSegment>;
}

const styles = {
  empty: {
    padding: 16,
    color: "var(--text-muted)",
    fontSize: 13,
    textAlign: "center" as const,
  },
};

function WirePropertiesComponent({ wireId, wires }: WirePropertiesProps) {
  const { runtime } = useSchematicRuntime();
  const wire = wires.get(wireId);

  if (!wire) {
    return <div style={styles.empty}>Wire not found</div>;
  }

  const fromRef = wire.fromPin ? runtime.getConfig<string>(wire.fromPin.deviceId as DeviceId, "ref") : undefined;
  const toRef = wire.toPin ? runtime.getConfig<string>(wire.toPin.deviceId as DeviceId, "ref") : undefined;

  return (
    <PropertySection title="Wire">
      <PropertyRow label="ID" value={wireId} />
      <PropertyRow label="Points" value={String(wire.points.length)} />
      {wire.fromPin && (
        <PropertyRow label="From" value={`${formatDeviceId(wire.fromPin.deviceId, fromRef)}-${wire.fromPin.pinName}`} />
      )}
      {wire.toPin && (
        <PropertyRow label="To" value={`${formatDeviceId(wire.toPin.deviceId, toRef)}-${wire.toPin.pinName}`} />
      )}
    </PropertySection>
  );
}

export const WireProperties = memo(WirePropertiesComponent);
WireProperties.displayName = "WireProperties";
