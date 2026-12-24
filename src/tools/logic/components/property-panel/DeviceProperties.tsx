"use client";

/**
 * Device properties section - displays details for a single selected device
 */

import { memo, useCallback, useMemo } from "react";
import type { DeviceId, PinConfigInfo, CompositePin } from "@/tools/logic/lib/types";
import type { ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { PropertySection } from "@/tools/logic/components/property-panel/PropertySection";
import { PropertyRow } from "@/tools/logic/components/property-panel/PropertyRow";
import { PinConfigRow } from "@/tools/logic/components/property-panel/PinConfigRow";
import { ConfigRow } from "@/tools/logic/components/property-panel/ConfigRow";
import { StringArrayConfigRow } from "@/tools/logic/components/property-panel/StringArrayConfigRow";
import { applyDeviceConfigChange } from "@/tools/logic/lib/apply-device-config-change";
import { useSchematicDocument, useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { detachedWiresNotice } from "@/tools/logic/lib/notices";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { formatDeviceId } from "@/tools/logic/lib/utils";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";

export interface DevicePropertiesProps {
  deviceId: DeviceId;
  mode: string;
  runtime: UseLogicRuntimeReturn;
  positions: Map<DeviceId, { x: number; y: number }>;
  onPinClick: (pin: CompositePin) => void;
}

const styles = {
  subheader: {
    fontSize: 10,
    fontWeight: 500,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.03em",
    marginBottom: 6,
  },
  empty: {
    padding: 16,
    color: "var(--text-muted)",
    fontSize: 13,
    textAlign: "center" as const,
  },
};

/**
 * Format category name for display
 */
function formatCategory(category: string): string {
  return category
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Validate reference designator format
 * Valid format: 1-3 uppercase letters followed by a non-negative number
 * Examples: A1, U1, R2, IC0, LED12
 */
const REF_PATTERN = /^[A-Z]{1,3}\d+$/;

function validateRef(value: unknown): boolean {
  if (typeof value !== "string") return false;
  return REF_PATTERN.test(value.toUpperCase());
}

function transformRef(value: string): string {
  return value.toUpperCase();
}

function DevicePropertiesComponent({
  deviceId,
  mode,
  runtime,
  positions,
  onPinClick,
}: DevicePropertiesProps) {
  // Straight from the document rather than through two more props: this panel
  // already renders inside the provider, and the config handler below needs the
  // wires so a pin-count change can take them with it.
  const { wires, updateWirePoints, updateWire } = useSchematicDocument();
  const { showNotice } = useSchematicFile();
  // The options and the configuration are read straight from the runtime, and the hook's
  // object is the same one for the life of the runtime: a change is heard here, or not at all.
  useRuntimeStatus(runtime.status, (status) => status.configVersion);
  const device = runtime.runtime.getDevice(deviceId);
  const position = positions.get(deviceId);
  const pinConfigs = runtime.runtime.getDevicePinConfigs(deviceId);
  const currentRef = runtime.getConfig<string>(deviceId, "ref") ?? "";

  // Handler for config changes - also applies the dependent updates the
  // definition's onConfigChange asks for
  const handleConfigChange = useCallback(
    (key: string) => (value: unknown) => {
      const result = applyDeviceConfigChange(runtime, deviceId, key, value, {
        positions,
        wires,
        updateWirePoints,
        updateWire,
      });
      const notice = detachedWiresNotice(result);
      if (notice) showNotice(notice);
    },
    [runtime, deviceId, positions, wires, updateWirePoints, updateWire, showNotice]
  );

  // Get config metadata from device definition (if available)
  const configMetadata: ConfigMetadata = useMemo(() => {
    return device?.definition.getConfigMetadata?.() ?? {};
  }, [device]);

  // After the hooks, so they run unconditionally on every render
  if (!device) {
    return <div style={styles.empty}>Device not found</div>;
  }

  // Separate pin configs by direction
  const inputPins = pinConfigs?.filter((p: PinConfigInfo) => p.direction === "input") ?? [];
  const outputPins = pinConfigs?.filter((p: PinConfigInfo) => p.direction === "output") ?? [];
  const bidirectionalPins = pinConfigs?.filter((p: PinConfigInfo) => p.direction === "bidirectional") ?? [];

  // Get config entries (excluding ref which we handle separately)
  const allConfigEntries = Array.from(device.context.config.entries()) as Array<[string, unknown]>;
  const configEntries = allConfigEntries.filter(([key]) => key !== "ref");

  // Split into editable and read-only entries based on metadata
  const editableConfigEntries = configEntries.filter(
    ([key]) => configMetadata[key]?.type !== "readonly"
  );
  const readOnlyConfigEntries = configEntries.filter(
    ([key]) => configMetadata[key]?.type === "readonly"
  );

  return (
    <>
      {/* Section 1: Device Information */}
      <PropertySection title="Device Information">
        <PropertyRow label="ID" value={formatDeviceId(deviceId, currentRef || undefined)} />
        <PropertyRow label="Type" value={device.type} />
        <PropertyRow label="Category" value={formatCategory(device.definition.category)} />
        {position && (
          <PropertyRow label="Position" value={`(${position.x}, ${position.y})`} />
        )}
      </PropertySection>

      {/* Section 2: Device Configuration (edit mode - editable fields) */}
      {mode === "edit" && (
        <PropertySection title="Device Configuration">
          {/* Ref is always available - format: 1-3 letters + number (e.g., U1, IC0) */}
          <ConfigRow
            label="ref"
            value={currentRef}
            onChange={handleConfigChange("ref")}
            validate={validateRef}
            transform={transformRef}
            placeholder="e.g., U1"
          />
          {/* Other editable device-specific config entries */}
          {editableConfigEntries.map(([key, value]) => {
            const fieldMetadata = configMetadata[key];
            // Use StringArrayConfigRow for string-array type
            if (fieldMetadata?.type === "string-array" && Array.isArray(value)) {
              return (
                <StringArrayConfigRow
                  key={key}
                  label={key}
                  value={value as string[]}
                  onChange={handleConfigChange(key)}
                  metadata={fieldMetadata}
                />
              );
            }
            return (
              <ConfigRow
                key={key}
                label={key}
                value={value}
                onChange={handleConfigChange(key)}
                metadata={fieldMetadata}
              />
            );
          })}
          {/* Read-only config entries */}
          {readOnlyConfigEntries.map(([key, value]) => (
            <PropertyRow key={key} label={key} value={String(value)} />
          ))}
        </PropertySection>
      )}

      {/* Section 2b: Device Configuration (read-only in non-edit modes) */}
      {mode !== "edit" && (currentRef || configEntries.length > 0) && (
        <PropertySection title="Device Configuration">
          {currentRef && <PropertyRow label="Ref" value={currentRef} />}
          {configEntries.map(([key, value]) => (
            <PropertyRow key={key} label={key} value={String(value)} />
          ))}
        </PropertySection>
      )}

      {/* Section 3: Pin Configuration (edit mode only) */}
      {mode === "edit" && (inputPins.length > 0 || outputPins.length > 0 || bidirectionalPins.length > 0) && (
        <PropertySection title="Pin Configuration">
          {/* Input pins */}
          {inputPins.length > 0 && (
            <>
              <div style={styles.subheader}>Inputs</div>
              {inputPins.map((pinConfig: PinConfigInfo) => (
                <PinConfigRow
                  key={pinConfig.pinName}
                  pinConfig={pinConfig}
                  deviceId={deviceId}
                  runtime={runtime}
                  onClick={() => onPinClick({ deviceId, pinName: pinConfig.pinName })}
                />
              ))}
            </>
          )}

          {/* Output pins */}
          {outputPins.length > 0 && (
            <>
              <div style={{ ...styles.subheader, marginTop: inputPins.length > 0 ? 12 : 0 }}>
                Outputs
              </div>
              {outputPins.map((pinConfig: PinConfigInfo) => (
                <PinConfigRow
                  key={pinConfig.pinName}
                  pinConfig={pinConfig}
                  deviceId={deviceId}
                  runtime={runtime}
                  onClick={() => onPinClick({ deviceId, pinName: pinConfig.pinName })}
                />
              ))}
            </>
          )}

          {/* Bidirectional pins */}
          {bidirectionalPins.length > 0 && (
            <>
              <div style={{ ...styles.subheader, marginTop: (inputPins.length > 0 || outputPins.length > 0) ? 12 : 0 }}>
                Bidirectional
              </div>
              {bidirectionalPins.map((pinConfig: PinConfigInfo) => (
                <PinConfigRow
                  key={pinConfig.pinName}
                  pinConfig={pinConfig}
                  deviceId={deviceId}
                  runtime={runtime}
                  onClick={() => onPinClick({ deviceId, pinName: pinConfig.pinName })}
                />
              ))}
            </>
          )}
        </PropertySection>
      )}
    </>
  );
}

export const DeviceProperties = memo(DevicePropertiesComponent);
DeviceProperties.displayName = "DeviceProperties";
