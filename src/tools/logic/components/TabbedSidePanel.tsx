"use client";

/**
 * TabbedSidePanel Component
 *
 * Left-side panel with tabbed content.
 * Shows different tabs based on the current mode:
 * - Edit mode: Properties, Devices
 * - Run/Debug mode: Runtime, Devices
 */

import { memo, useState, useCallback, type ReactNode } from "react";
import { useTabList } from "@/core/hooks/useTabList";
import type { ComponentMode, Decoration, DecorationId, DeviceId, CompositePin, Junction, JunctionId, PinConfigInfo, RegisteredDevice, WireId, WireSegment } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime, useSchematicDocument, useSchematicSelection, useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { detachedWiresNotice } from "@/tools/logic/lib/notices";
import { pinsOnEveryDevice } from "@/tools/logic/lib/common-pins";
import { ItemListPanel } from "@/tools/logic/components/ItemListPanel";
import { RuntimeControlPanel } from "@/tools/logic/components/RuntimeControlPanel";
import { TickLogPanel } from "@/tools/logic/components/TickLogPanel";
import { DecorationProperties } from "@/tools/logic/components/property-panel/DecorationProperties";
import { JunctionProperties } from "@/tools/logic/components/property-panel/JunctionProperties";
import { formatDeviceId, formatDeviceIdentifier, oneOrMixed } from "@/tools/logic/lib/utils";
import { ConfigRow } from "@/tools/logic/components/property-panel/ConfigRow";
import { StringArrayConfigRow } from "@/tools/logic/components/property-panel/StringArrayConfigRow";
import { applyDeviceConfigChange } from "@/tools/logic/lib/apply-device-config-change";
import type { ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { isValidRef, normalizeRef, REF_RULE } from "@/tools/logic/lib/config-values";
import { DEVICE_CATEGORY_LABELS } from "@/tools/logic/lib/devices/categories";
import { PIN_OPTION_LABELS } from "@/tools/logic/components/property-panel/pinOptionLabels";
import { TriStateToggle } from "@/tools/logic/components/property-panel/TriStateToggle";

/** Tab definition */
interface Tab {
  id: string;
  label: string;
  icon?: ReactNode;
}

/** Get tabs for a given mode */
function getTabsForMode(mode: ComponentMode): Tab[] {
  switch (mode) {
    case "edit":
      return [
        { id: "properties", label: "Properties" },
        { id: "items", label: "Items" },
      ];
    case "run":
      return [
        { id: "runtime", label: "Runtime" },
        { id: "items", label: "Items" },
      ];
    case "debug":
      return [
        { id: "runtime", label: "Debug" },
        { id: "ticklog", label: "Tick Log" },
        { id: "items", label: "Items" },
      ];
    default:
      return [];
  }
}

/**
 * TabbedSidePanel component
 */
/**
 * @param floating - lay the panel over the canvas rather than beside it. Used
 *   below `lg`, where its fixed 280px plus the two rails exceeded the whole
 *   viewport and left the canvas with no width at all.
 */
function TabbedSidePanelComponent({ floating = false }: { floating?: boolean }) {
  const { mode } = useSchematicMode();
  const { selection } = useSchematicSelection();
  const [activeTab, setActiveTab] = useState<string>("properties");

  const tabs = getTabsForMode(mode);

  // Reset to first tab when mode changes
  const handleTabClick = useCallback((tabId: string) => {
    setActiveTab(tabId);
  }, []);

  // Ensure active tab is valid for current mode
  const validActiveTab = tabs.find((t) => t.id === activeTab) ? activeTab : (tabs[0]?.id ?? "");
  const { tabListProps, getTabProps, getPanelProps } = useTabList({ tabs, activeTab: validActiveTab, onSelect: setActiveTab });

  // Don't show if no tabs
  if (tabs.length === 0) {
    return <div style={{ display: "none" }} />;
  }

  return (
    <div
      style={
        floating
          ? {
              ...styles.container,
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              zIndex: 20,
              // Never wider than the viewport it is floating over.
              width: "min(280px, 85vw)",
              boxShadow: "2px 0 12px rgba(0,0,0,0.5)",
            }
          : styles.container
      }
    >
      {/* Tab bar */}
      <div {...tabListProps} aria-label="Side panel" style={styles.tabBar}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            {...getTabProps(tab.id)}
            onClick={() => handleTabClick(tab.id)}
            style={{
              ...styles.tab,
              ...(validActiveTab === tab.id ? styles.activeTab : {}),
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div {...getPanelProps(validActiveTab)} style={styles.content}>
        {validActiveTab === "properties" && <PropertiesContent />}
        {validActiveTab === "items" && <ItemListPanel />}
        {validActiveTab === "runtime" && (
          <RuntimeControlPanel initialCollapsed={false} mode={mode as "run" | "debug"} />
        )}
        {validActiveTab === "ticklog" && <TickLogPanel />}
      </div>
    </div>
  );
}

/**
 * Properties content (extracted from PropertyPanel logic)
 */
function PropertiesContent() {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { wires, positions, junctions, decorations, updateWirePoints, updateWire } = useSchematicDocument();
  const { showNotice } = useSchematicFile();
  const { selection, setHighlightedPin } = useSchematicSelection();

  const handlePinClick = useCallback(
    (pin: CompositePin) => {
      setHighlightedPin(pin);
    },
    [setHighlightedPin]
  );

  if (!selection) {
    return <div style={styles.empty}>No selection</div>;
  }

  if (selection.type === "device") {
    const device = runtime.runtime.getDevice(selection.deviceId);
    const position = positions.get(selection.deviceId);
    const pinConfigs = runtime.runtime.getDevicePinConfigs(selection.deviceId);
    const deviceRef = runtime.getConfig<string>(selection.deviceId, "ref");

    if (!device) {
      return <div style={styles.empty}>Device not found</div>;
    }

    // Separate input and output pin configs
    const inputPins = pinConfigs?.filter((p) => p.direction === "input") ?? [];
    const outputPins = pinConfigs?.filter((p) => p.direction === "output") ?? [];

    // Get config metadata from device definition
    const configMetadata: ConfigMetadata = device.definition.getConfigMetadata?.() ?? {};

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

    // Handler for config changes - applies the definition's dependent updates
    // too, exactly as the PropertyPanel path does
    const handleConfigChange = (key: string) => (value: unknown) => {
      const result = applyDeviceConfigChange(runtime, selection.deviceId, key, value, {
        positions,
        wires,
        updateWirePoints,
        updateWire,
      });
      const notice = detachedWiresNotice(result);
      if (notice) showNotice(notice);
    };

    return (
      <>
        {/* Device Information */}
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Device Information</div>
          <div style={styles.row}>
            <span style={styles.label}>ID</span>
            <span style={styles.value}>{formatDeviceId(selection.deviceId, deviceRef)}</span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Type</span>
            <span style={styles.value}>{device.type}</span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Category</span>
            <span style={styles.value}>{DEVICE_CATEGORY_LABELS[device.definition.category]}</span>
          </div>
          {position && (
            <div style={styles.row}>
              <span style={styles.label}>Position</span>
              <span style={styles.value}>({position.x}, {position.y})</span>
            </div>
          )}
        </div>

        {/* Device Configuration (edit mode - editable fields) */}
        {mode === "edit" && (
          <div style={styles.section}>
            <div style={styles.sectionTitle}>Device Configuration</div>
            {/* Ref is always available - format: 1-3 letters + number (e.g., U1, IC0) */}
            <ConfigRow
              label="ref"
              value={deviceRef ?? ""}
              onChange={handleConfigChange("ref")}
              validate={isValidRef}
              transform={normalizeRef}
              invalidMessage={REF_RULE}
              placeholder="e.g., U1"
            />
            {/* Other editable device-specific config entries */}
            {editableConfigEntries.map(([key, value]) =>
              // A list of strings has a row of its own, a field to a string.
              // The row for one text value showed the list joined with
              // commas and committed that on blur, typed in or not: a bus
              // maker's pin names became one string.
              configMetadata[key]?.type === "string-array" && Array.isArray(value) ? (
                <StringArrayConfigRow
                  key={key}
                  label={key}
                  value={value as string[]}
                  onChange={handleConfigChange(key)}
                  metadata={configMetadata[key]}
                />
              ) : (
                <ConfigRow
                  key={key}
                  label={key}
                  value={value}
                  onChange={handleConfigChange(key)}
                  metadata={configMetadata[key]}
                />
              ),
            )}
            {/* Read-only config entries */}
            {readOnlyConfigEntries.map(([key, value]) => (
              <div key={key} style={styles.row}>
                <span style={styles.label}>{key}</span>
                <span style={styles.value}>{String(value)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Device Configuration (read-only in non-edit modes) */}
        {mode !== "edit" && (deviceRef || configEntries.length > 0) && (
          <div style={styles.section}>
            <div style={styles.sectionTitle}>Device Configuration</div>
            {deviceRef && (
              <div style={styles.row}>
                <span style={styles.label}>Ref</span>
                <span style={styles.value}>{deviceRef}</span>
              </div>
            )}
            {configEntries.map(([key, value]) => (
              <div key={key} style={styles.row}>
                <span style={styles.label}>{key}</span>
                <span style={styles.value}>{String(value)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Pin Configuration (edit mode only) */}
        {mode === "edit" && (inputPins.length > 0 || outputPins.length > 0) && (
          <div style={styles.section}>
            <div style={styles.sectionTitle}>Pin Configuration</div>
            {inputPins.length > 0 && (
              <>
                <div style={styles.subheader}>Inputs</div>
                {inputPins.map((pinConfig) => (
                  <PinConfigRow
                    key={pinConfig.pinName}
                    pinConfig={pinConfig}
                    deviceId={selection.deviceId}
                    runtime={runtime}
                    onClick={() => handlePinClick({ deviceId: selection.deviceId, pinName: pinConfig.pinName })}
                  />
                ))}
              </>
            )}
            {outputPins.length > 0 && (
              <>
                <div style={{ ...styles.subheader, marginTop: inputPins.length > 0 ? 12 : 0 }}>
                  Outputs
                </div>
                {outputPins.map((pinConfig) => (
                  <PinConfigRow
                    key={pinConfig.pinName}
                    pinConfig={pinConfig}
                    deviceId={selection.deviceId}
                    runtime={runtime}
                    onClick={() => handlePinClick({ deviceId: selection.deviceId, pinName: pinConfig.pinName })}
                  />
                ))}
              </>
            )}
          </div>
        )}
      </>
    );
  }

  if (selection.type === "wire") {
    const wire = wires.get(selection.wireId);
    if (!wire) {
      return <div style={styles.empty}>Wire not found</div>;
    }

    const fromRef = wire.fromPin ? runtime.getConfig<string>(wire.fromPin.deviceId as DeviceId, "ref") : undefined;
    const toRef = wire.toPin ? runtime.getConfig<string>(wire.toPin.deviceId as DeviceId, "ref") : undefined;

    return (
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Wire</div>
        <div style={styles.row}>
          <span style={styles.label}>ID</span>
          <span style={styles.value}>{selection.wireId}</span>
        </div>
        <div style={styles.row}>
          <span style={styles.label}>Points</span>
          <span style={styles.value}>{wire.points.length}</span>
        </div>
        {wire.fromPin && (
          <div style={styles.row}>
            <span style={styles.label}>From</span>
            <span style={styles.value}>{formatDeviceId(wire.fromPin.deviceId, fromRef)}-{wire.fromPin.pinName}</span>
          </div>
        )}
        {wire.toPin && (
          <div style={styles.row}>
            <span style={styles.label}>To</span>
            <span style={styles.value}>{formatDeviceId(wire.toPin.deviceId, toRef)}-{wire.toPin.pinName}</span>
          </div>
        )}
      </div>
    );
  }

  if (selection.type === "multi") {
    return (
      <MultiSelectionContent
        deviceIds={selection.deviceIds}
        wireIds={selection.wireIds}
        junctionIds={selection.junctionIds ?? []}
        decorationIds={selection.decorationIds ?? []}
        mode={mode}
        runtime={runtime}
        wires={wires}
        junctions={junctions}
        decorations={decorations}
      />
    );
  }

  if (selection.type === "decoration") {
    return <DecorationProperties decorationId={selection.decorationId} />;
  }

  if (selection.type === "junction") {
    return <JunctionProperties junctionId={selection.junctionId} />;
  }

  // Every kind of selection is drawn above: a new kind fails typecheck here.
  return selection satisfies never;
}

/**
 * iOS-style toggle switch
 */
function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** What it switches, for a screen reader */
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      style={{
        width: 44,
        height: 24,
        borderRadius: 12,
        backgroundColor: checked ? "var(--status-ok)" : "var(--border-default)",
        border: "none",
        cursor: "pointer",
        position: "relative",
        transition: "background-color 0.2s ease",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: checked ? 22 : 2,
          width: 20,
          height: 20,
          borderRadius: "50%",
          backgroundColor: "var(--text-primary)",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.3)",
          transition: "left 0.2s ease",
        }}
      />
    </button>
  );
}

/**
 * Pin config toggle row
 */
function PinConfigRow({
  pinConfig,
  deviceId,
  runtime,
  onClick,
}: {
  pinConfig: PinConfigInfo;
  deviceId: DeviceId;
  runtime: UseLogicRuntimeReturn;
  onClick: () => void;
}) {
  // Inputs expose their inversion, outputs their open-collector mode — the same single
  // option per direction the batch rows below edit.
  const option = pinOptionFor(pinConfig.direction);
  const handleToggle = useCallback(
    (checked: boolean) => {
      runtime.setPinConfigOption(deviceId, pinConfig.pinName, option, checked);
    },
    [runtime, deviceId, pinConfig.pinName, option]
  );

  const label = PIN_OPTION_LABELS[option];

  return (
    <div style={styles.pinRow} onClick={onClick}>
      <div style={styles.pinInfo}>
        <span style={styles.pinName}>{pinConfig.pinName}</span>
        <span style={styles.pinLabel}>{label}</span>
      </div>
      <ToggleSwitch label={`${pinConfig.pinName} ${label}`} checked={pinConfig.options[option] ?? false} onChange={handleToggle} />
    </div>
  );
}

/**
 * Multi-selection content with batch editing
 */
function MultiSelectionContent({
  deviceIds,
  wireIds,
  junctionIds,
  decorationIds,
  mode,
  runtime,
  wires,
  junctions,
  decorations,
}: {
  deviceIds: string[];
  wireIds: string[];
  junctionIds: JunctionId[];
  decorationIds: DecorationId[];
  mode: string;
  runtime: UseLogicRuntimeReturn;
  wires: Map<WireId, WireSegment>;
  junctions: ReadonlyMap<JunctionId, Junction>;
  decorations: ReadonlyMap<DecorationId, Decoration>;
}) {
  // Get all devices
  const devices = deviceIds
    .map((id) => ({ id, device: runtime.runtime.getDevice(id as DeviceId) }))
    .filter((d): d is { id: string; device: NonNullable<typeof d.device> } => d.device !== undefined);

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
      {/* Selection Summary */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Selection Summary</div>
        <div style={styles.row}>
          <span style={styles.label}>Devices</span>
          <span style={styles.value}>{deviceIds.length}</span>
        </div>
        {wireIds.length > 0 && (
          <div style={styles.row}>
            <span style={styles.label}>Wires</span>
            <span style={styles.value}>{wireIds.length}</span>
          </div>
        )}
        {junctionIds.length > 0 && (
          <div style={styles.row}>
            <span style={styles.label}>Junctions</span>
            <span style={styles.value}>{junctionIds.length}</span>
          </div>
        )}
        {decorationIds.length > 0 && (
          <div style={styles.row}>
            <span style={styles.label}>Decorations</span>
            <span style={styles.value}>{decorationIds.length}</span>
          </div>
        )}
        <div style={styles.row}>
          <span style={styles.label}>Type</span>
          <span style={styles.value}>
            {oneOrMixed(types, "type")}
          </span>
        </div>
        <div style={styles.row}>
          <span style={styles.label}>Category</span>
          <span style={styles.value}>{categoryDisplay}</span>
        </div>
      </div>

      {/* Batch Pin Configuration (edit mode, same type only) */}
      {mode === "edit" && isSameType && commonPinConfigs && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Batch Pin Configuration</div>
          {commonPinConfigs.inputPins.length === 0 && commonPinConfigs.outputPins.length === 0 ? (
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
            </>
          )}
        </div>
      )}

      {/* Message when types are mixed */}
      {mode === "edit" && !isSameType && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Pin Configuration</div>
          <div style={styles.noConfig}>
            Select devices of the same type to batch edit pin configurations
          </div>
        </div>
      )}

      {/* Selected devices list */}
      <div style={styles.section}>
        <div style={styles.sectionTitle}>Selected Devices</div>
        <div style={styles.deviceList}>
          {deviceIds.map((deviceId) => {
            const device = runtime.runtime.getDevice(deviceId as DeviceId);
            if (!device) return null;
            const deviceRef = runtime.getConfig<string>(deviceId as DeviceId, "ref");
            return (
              <div key={deviceId} style={styles.selectedDeviceItem}>
                <span style={styles.selectedDeviceId}>{formatDeviceIdentifier(deviceId, deviceRef, device.type)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected wires list */}
      {wireIds.length > 0 && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Selected Wires</div>
          <div style={styles.deviceList}>
            {wireIds.map((wireId) => {
              const wire = wires.get(wireId as WireId);
              if (!wire) return null;
              return (
                <div key={wireId} style={styles.selectedDeviceItem}>
                  <span style={styles.selectedDeviceId}>{wireId}</span>
                  <span style={styles.selectedDeviceType}>
                    {wire.fromPin && wire.toPin
                      ? `${wire.fromPin.deviceId}.${wire.fromPin.pinName} → ${wire.toPin.deviceId}.${wire.toPin.pinName}`
                      : "Incomplete"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected junctions list */}
      {junctionIds.length > 0 && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Selected Junctions</div>
          <div style={styles.deviceList}>
            {junctionIds.map((junctionId) => {
              const junction = junctions.get(junctionId);
              if (!junction) return null;
              return (
                <div key={junctionId} style={styles.selectedDeviceItem}>
                  <span style={styles.selectedDeviceId}>{junctionId}</span>
                  <span style={styles.selectedDeviceType}>{`${Math.round(junction.position.x)}, ${Math.round(junction.position.y)}`}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected decorations list */}
      {decorationIds.length > 0 && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Selected Decorations</div>
          <div style={styles.deviceList}>
            {decorationIds.map((decorationId) => {
              const decoration = decorations.get(decorationId);
              if (!decoration) return null;
              return (
                <div key={decorationId} style={styles.selectedDeviceItem}>
                  <span style={styles.selectedDeviceId}>{decorationId}</span>
                  <span style={styles.selectedDeviceType}>{decoration.type}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Batch pin config info with mixed state support
 */
type BatchPinConfigInfo = {
  pinName: string;
  direction: "input" | "output";
  option: "inverted" | "openCollector";
  value: boolean | "mixed";
};

/** The one pin option each direction exposes in the side panel. */
function pinOptionFor(direction: PinConfigInfo["direction"]): "inverted" | "openCollector" {
  return direction === "input" ? "inverted" : "openCollector";
}

/**
 * Get common pin configs across multiple devices of the same type
 */
function getCommonPinConfigs(
  devices: Array<{ id: string; device: RegisteredDevice }>,
  runtime: UseLogicRuntimeReturn
): { inputPins: BatchPinConfigInfo[]; outputPins: BatchPinConfigInfo[] } | null {
  if (devices.length === 0) return null;

  // Get pin configs for each device
  const allPinConfigs = devices.map((d) => ({
    id: d.id,
    configs: runtime.runtime.getDevicePinConfigs(d.id as DeviceId),
  }));

  if (!allPinConfigs[0].configs) return null;

  const inputPins: BatchPinConfigInfo[] = [];
  const outputPins: BatchPinConfigInfo[] = [];

  // The pins every selected device has: a toggle is written to all of them
  for (const pins of pinsOnEveryDevice(allPinConfigs.map((pc) => pc.configs))) {
    const pinConfig = pins[0];
    if (pinConfig.direction !== "input" && pinConfig.direction !== "output") continue;
    const option = pinOptionFor(pinConfig.direction);
    // Check if all devices have the same value for this pin
    const values = pins.map((pin) => pin.options[option] ?? false);

    const allSame = values.every((v) => v === values[0]);
    const batchValue: boolean | "mixed" = allSame ? values[0] : "mixed";

    const batchPinInfo: BatchPinConfigInfo = {
      pinName: pinConfig.pinName,
      direction: pinConfig.direction,
      option,
      value: batchValue,
    };

    if (pinConfig.direction === "input") {
      inputPins.push(batchPinInfo);
    } else {
      outputPins.push(batchPinInfo);
    }
  }

  return { inputPins, outputPins };
}

/**
 * Batch pin config toggle row with mixed state support
 */
function BatchPinConfigRow({
  pinInfo,
  deviceIds,
  runtime,
}: {
  pinInfo: BatchPinConfigInfo;
  deviceIds: string[];
  runtime: UseLogicRuntimeReturn;
}) {
  const handleToggle = useCallback(
    (checked: boolean) => {
      // Apply to all selected devices
      for (const deviceId of deviceIds) {
        runtime.setPinConfigOption(deviceId as DeviceId, pinInfo.pinName, pinInfo.option, checked);
      }
    },
    [runtime, deviceIds, pinInfo.pinName, pinInfo.option]
  );

  const label = PIN_OPTION_LABELS[pinInfo.option];
  const isMixed = pinInfo.value === "mixed";

  return (
    <div style={styles.pinRow}>
      <div style={styles.pinInfo}>
        <span style={styles.pinName}>{pinInfo.pinName}</span>
        <span style={styles.pinLabel}>
          {label}
          {isMixed && <span style={styles.mixedIndicator}> (mixed)</span>}
        </span>
      </div>
      <TriStateToggle
        label={`${pinInfo.pinName} ${label}`}
        checked={isMixed ? null : (pinInfo.value as boolean)}
        onChange={handleToggle}
      />
    </div>
  );
}

/** Styles */
const styles = {
  container: {
    width: 280,
    backgroundColor: "var(--surface-secondary)",
    borderRight: "1px solid var(--border-default)",
    display: "flex",
    flexDirection: "column" as const,
    overflow: "hidden",
  },
  tabBar: {
    display: "flex",
    backgroundColor: "var(--retro-dark)",
    borderBottom: "1px solid var(--border-default)",
  },
  tab: {
    flex: 1,
    padding: "10px 12px",
    fontSize: 12,
    fontWeight: 500,
    color: "var(--text-muted)",
    backgroundColor: "transparent",
    border: "none",
    borderBottom: "2px solid transparent",
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  activeTab: {
    color: "var(--retro-cyan)",
    borderBottom: "2px solid var(--retro-cyan)",
    backgroundColor: "rgba(59, 130, 246, 0.1)",
  },
  content: {
    flex: 1,
    padding: 12,
    overflowY: "auto" as const,
  },
  empty: {
    color: "var(--text-muted)",
    fontSize: 13,
    textAlign: "center" as const,
    padding: 20,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    marginBottom: 8,
    paddingBottom: 6,
    borderBottom: "1px solid var(--border-default)",
  },
  subheader: {
    fontSize: 10,
    fontWeight: 500,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.03em",
    marginBottom: 6,
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 12,
    padding: "4px 0",
  },
  label: {
    color: "var(--text-secondary)",
  },
  value: {
    color: "var(--text-primary)",
    fontFamily: "monospace",
    fontSize: 11,
  },
  pinRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 10px",
    backgroundColor: "var(--retro-dark)",
    borderRadius: 6,
    cursor: "pointer",
    marginBottom: 4,
  },
  pinInfo: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 2,
  },
  pinName: {
    fontSize: 12,
    color: "var(--text-primary)",
    fontWeight: 500,
  },
  pinLabel: {
    fontSize: 10,
    color: "var(--text-muted)",
  },
  deviceList: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 4,
    maxHeight: 200,
    overflowY: "auto" as const,
  },
  selectedDeviceItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "6px 10px",
    backgroundColor: "var(--retro-dark)",
    borderRadius: 4,
    borderLeft: "2px solid var(--retro-cyan)",
  },
  selectedDeviceId: {
    fontSize: 12,
    color: "var(--text-primary)",
    fontFamily: "monospace",
    fontWeight: 500,
  },
  selectedDeviceType: {
    fontSize: 10,
    color: "var(--text-muted)",
  },
  noConfig: {
    fontSize: 12,
    color: "var(--text-muted)",
    fontStyle: "italic" as const,
    padding: "8px 0",
  },
  mixedIndicator: {
    color: "var(--retro-violet)",
    fontStyle: "italic" as const,
  },
};

export const TabbedSidePanel = memo(TabbedSidePanelComponent);
TabbedSidePanel.displayName = "TabbedSidePanel";
