"use client";

/**
 * Multi-device properties section - for batch editing multiple devices
 */

import { memo } from "react";
import { pinsOnEveryDevice } from "@/tools/logic/lib/common-pins";
import type { Decoration, DecorationId, DeviceId, Junction, JunctionId, PinConfigInfo, PinConfigOptionType, RegisteredDevice, WireId, WireSegment } from "@/tools/logic/lib/types";
import { formatDeviceIdentifier, oneOrMixed } from "@/tools/logic/lib/utils";
import { PropertySection } from "@/tools/logic/components/property-panel/PropertySection";
import { PropertyRow } from "@/tools/logic/components/property-panel/PropertyRow";
import { BatchPinConfigRow, type BatchPinConfigInfo, type BatchOptionValue } from "@/tools/logic/components/property-panel/BatchPinConfigRow";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import { DEVICE_CATEGORY_LABELS } from "@/tools/logic/lib/devices/categories";
import { formatCount } from "@/core/lib/utils/formatting";

export interface MultiDevicePropertiesProps {
  deviceIds: DeviceId[];
  /** The wires selected with the devices, if any */
  wireIds?: WireId[];
  /** The sheet's wires, to say where each selected one runs */
  wires?: ReadonlyMap<WireId, WireSegment>;
  /** The junctions and decorations selected with the devices, if any, and the sheet's own to describe them from */
  junctionIds?: JunctionId[];
  junctions?: ReadonlyMap<JunctionId, Junction>;
  decorationIds?: DecorationId[];
  decorations?: ReadonlyMap<DecorationId, Decoration>;
  mode: string;
  runtime: UseLogicRuntimeReturn;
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
  noConfig: {
    fontSize: 12,
    color: "var(--text-muted)",
    fontStyle: "italic" as const,
    padding: "4px 0",
  },
  empty: {
    padding: 16,
    color: "var(--text-muted)",
    fontSize: 13,
    textAlign: "center" as const,
  },
  list: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 4,
    maxHeight: 200,
    overflowY: "auto" as const,
  },
  listItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "6px 10px",
    backgroundColor: "var(--retro-dark)",
    borderRadius: 4,
    borderLeft: "2px solid var(--retro-cyan)",
  },
  listItemName: {
    fontSize: 12,
    color: "var(--text-primary)",
    fontFamily: "monospace",
    fontWeight: 500,
  },
  listItemDetail: {
    fontSize: 10,
    color: "var(--text-muted)",
  },
};

/**
 * Get common pin configs across multiple devices of the same type
 */
function getCommonPinConfigs(
  devices: Array<{ id: DeviceId; device: RegisteredDevice }>,
  runtime: UseLogicRuntimeReturn
): { inputPins: BatchPinConfigInfo[]; outputPins: BatchPinConfigInfo[]; bidirectionalPins: BatchPinConfigInfo[] } | null {
  if (devices.length === 0) return null;

  // Get pin configs for each device
  const allPinConfigs = devices.map((d) => ({
    id: d.id,
    configs: runtime.runtime.getDevicePinConfigs(d.id) as PinConfigInfo[] | undefined,
  }));

  if (!allPinConfigs[0].configs) return null;

  const inputPins: BatchPinConfigInfo[] = [];
  const outputPins: BatchPinConfigInfo[] = [];
  const bidirectionalPins: BatchPinConfigInfo[] = [];

  // The pins every selected device has: a toggle is written to all of them
  for (const pins of pinsOnEveryDevice(allPinConfigs.map((pc) => pc.configs))) {
    const pinConfig = pins[0];
    // Build option values with mixed state detection
    const optionValues: Record<PinConfigOptionType, BatchOptionValue> = {
      inverted: false,
      openCollector: false,
      terminated: false,
    };

    for (const option of pinConfig.availableOptions) {
      const values = pins.map((pin) => pin.options[option] ?? false);

      const allSame = values.every((v) => v === values[0]);
      optionValues[option] = allSame ? values[0] : "mixed";
    }

    const batchPinInfo: BatchPinConfigInfo = {
      pinName: pinConfig.pinName,
      direction: pinConfig.direction,
      optionValues,
      availableOptions: pinConfig.availableOptions,
    };

    if (pinConfig.direction === "input") {
      inputPins.push(batchPinInfo);
    } else if (pinConfig.direction === "output") {
      outputPins.push(batchPinInfo);
    } else {
      bidirectionalPins.push(batchPinInfo);
    }
  }

  return { inputPins, outputPins, bidirectionalPins };
}

function MultiDevicePropertiesComponent({
  deviceIds,
  wireIds = [],
  wires,
  junctionIds = [],
  junctions,
  decorationIds = [],
  decorations,
  mode,
  runtime,
}: MultiDevicePropertiesProps) {
  // The options and the configuration are read straight from the runtime, and the hook's
  // object is the same one for the life of the runtime: a change is heard here, or not at all.
  useRuntimeStatus(runtime.status, (status) => status.configVersion);

  // Get all devices
  const devices = deviceIds
    .map((id) => ({ id, device: runtime.runtime.getDevice(id) }))
    .filter((d): d is { id: DeviceId; device: RegisteredDevice } => d.device !== undefined);

  if (devices.length === 0) {
    return <div style={styles.empty}>No devices found</div>;
  }

  // Check if all devices are the same type
  const types = [...new Set(devices.map((d) => d.device.type))];
  const isSameType = types.length === 1;

  // Get categories
  const categories = [...new Set(devices.map((d) => d.device.definition.category))];
  const categoryDisplay = oneOrMixed(categories.map((category) => DEVICE_CATEGORY_LABELS[category]), "category", "categories");

  // Get common pin configs (only if all same type)
  const commonPinConfigs = isSameType ? getCommonPinConfigs(devices, runtime) : null;

  return (
    <>
      {/* Section 1: Selection Summary */}
      <PropertySection title="Selection Summary">
        <PropertyRow label="Selected" value={formatCount(deviceIds.length, "device")} />
        {wireIds.length > 0 && <PropertyRow label="Wires" value={String(wireIds.length)} />}
        {junctionIds.length > 0 && <PropertyRow label="Junctions" value={String(junctionIds.length)} />}
        {decorationIds.length > 0 && <PropertyRow label="Decorations" value={String(decorationIds.length)} />}
        <PropertyRow
          label="Type"
          value={oneOrMixed(types, "type")}
        />
        <PropertyRow label="Category" value={categoryDisplay} />
      </PropertySection>

      {/* Section 2: Batch Pin Configuration (edit mode, same type only) */}
      {mode === "edit" && isSameType && commonPinConfigs && (
        <PropertySection title="Batch Pin Configuration">
          {commonPinConfigs.inputPins.length === 0 && commonPinConfigs.outputPins.length === 0 && commonPinConfigs.bidirectionalPins.length === 0 ? (
            <div style={styles.noConfig}>No configurable pins</div>
          ) : (
            <>
              {/* Input pins */}
              {commonPinConfigs.inputPins.length > 0 && (
                <>
                  <div style={styles.subheader}>Inputs</div>
                  {commonPinConfigs.inputPins.map((pinInfo) => (
                    <BatchPinConfigRow
                      key={pinInfo.pinName}
                      pinInfo={pinInfo}
                      deviceIds={deviceIds}
                      runtime={runtime}
                    />
                  ))}
                </>
              )}

              {/* Output pins */}
              {commonPinConfigs.outputPins.length > 0 && (
                <>
                  <div style={{ ...styles.subheader, marginTop: commonPinConfigs.inputPins.length > 0 ? 12 : 0 }}>
                    Outputs
                  </div>
                  {commonPinConfigs.outputPins.map((pinInfo) => (
                    <BatchPinConfigRow
                      key={pinInfo.pinName}
                      pinInfo={pinInfo}
                      deviceIds={deviceIds}
                      runtime={runtime}
                    />
                  ))}
                </>
              )}

              {/* Bidirectional pins */}
              {commonPinConfigs.bidirectionalPins.length > 0 && (
                <>
                  <div style={{ ...styles.subheader, marginTop: (commonPinConfigs.inputPins.length > 0 || commonPinConfigs.outputPins.length > 0) ? 12 : 0 }}>
                    Bidirectional
                  </div>
                  {commonPinConfigs.bidirectionalPins.map((pinInfo) => (
                    <BatchPinConfigRow
                      key={pinInfo.pinName}
                      pinInfo={pinInfo}
                      deviceIds={deviceIds}
                      runtime={runtime}
                    />
                  ))}
                </>
              )}
            </>
          )}
        </PropertySection>
      )}

      {/* Message when types are mixed */}
      {mode === "edit" && !isSameType && (
        <PropertySection title="Pin Configuration">
          <div style={styles.noConfig}>
            Select devices of the same type to batch edit pin configurations
          </div>
        </PropertySection>
      )}

      {/* What is selected: the devices, then the wires */}
      <PropertySection title="Selected Devices">
        <div style={styles.list}>
          {devices.map(({ id, device }) => (
            <div key={id} style={styles.listItem}>
              <span style={styles.listItemName}>{formatDeviceIdentifier(id, runtime.getConfig<string>(id, "ref"), device.type)}</span>
            </div>
          ))}
        </div>
      </PropertySection>

      {wireIds.length > 0 && (
        <PropertySection title="Selected Wires">
          <div style={styles.list}>
            {wireIds.map((wireId) => {
              const wire = wires?.get(wireId);
              if (!wire) return null;
              return (
                <div key={wireId} style={styles.listItem}>
                  <span style={styles.listItemName}>{wireId}</span>
                  <span style={styles.listItemDetail}>
                    {wire.fromPin && wire.toPin
                      ? `${wire.fromPin.deviceId}.${wire.fromPin.pinName} → ${wire.toPin.deviceId}.${wire.toPin.pinName}`
                      : "Incomplete"}
                  </span>
                </div>
              );
            })}
          </div>
        </PropertySection>
      )}

      {junctionIds.length > 0 && (
        <PropertySection title="Selected Junctions">
          <div style={styles.list}>
            {junctionIds.map((junctionId) => {
              const junction = junctions?.get(junctionId);
              if (!junction) return null;
              return (
                <div key={junctionId} style={styles.listItem}>
                  <span style={styles.listItemName}>{junctionId}</span>
                  <span style={styles.listItemDetail}>{`${Math.round(junction.position.x)}, ${Math.round(junction.position.y)}`}</span>
                </div>
              );
            })}
          </div>
        </PropertySection>
      )}

      {decorationIds.length > 0 && (
        <PropertySection title="Selected Decorations">
          <div style={styles.list}>
            {decorationIds.map((decorationId) => {
              const decoration = decorations?.get(decorationId);
              if (!decoration) return null;
              return (
                <div key={decorationId} style={styles.listItem}>
                  <span style={styles.listItemName}>{decorationId}</span>
                  <span style={styles.listItemDetail}>{decoration.type}</span>
                </div>
              );
            })}
          </div>
        </PropertySection>
      )}
    </>
  );
}

export const MultiDeviceProperties = memo(MultiDevicePropertiesComponent);
MultiDeviceProperties.displayName = "MultiDeviceProperties";
