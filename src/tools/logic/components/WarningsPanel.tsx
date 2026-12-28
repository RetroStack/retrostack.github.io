"use client";

/**
 * WarningsPanel Component
 *
 * Bottom panel showing validation warnings and errors from the runtime:
 * what validate() finds in the wiring merged with the runtime's own
 * diagnostics (devices whose compute threw, a tick that never settled).
 * Collapsed by default, shows error/warning count.
 * Visible in edit, debug, and run modes.
 *
 * Features:
 * - Group by device or by issue type
 * - Toggle visibility of errors and warnings
 */

import { memo, useState, useCallback, useMemo } from "react";
import type { ValidationError, ValidationWarning, ValidationResult, DeviceId } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import { mergeValidationResults } from "@/tools/logic/lib/diagnostics";
import { formatDeviceIdentifier } from "@/tools/logic/lib/utils";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import { formatCount } from "@/core/lib/utils/formatting";

export interface WarningsPanelProps {
  /** Whether the panel starts collapsed (default: true) */
  initialCollapsed?: boolean;
}

type GroupMode = "type" | "device";

/** A group in "type" mode: all errors or all warnings. */
type TypeGroup = { label: string; items: (ValidationError | ValidationWarning)[]; type: "error" | "warning" };
/** A group in "device" mode: one device's errors and warnings together. */
type DeviceGroup = { label: string; items: (ValidationError | ValidationWarning)[]; errors: ValidationError[]; warnings: ValidationWarning[] };

function isDeviceGroup(group: TypeGroup | DeviceGroup): group is DeviceGroup {
  return "errors" in group;
}

/** Group key for diagnostics that describe the schematic, not one device. */
const SCHEMATIC_GROUP = "__schematic__";

/**
 * WarningsPanel component
 */
function WarningsPanelComponent({ initialCollapsed = true }: WarningsPanelProps) {
  const { mode } = useSchematicMode();
  const { runtime, schematicVersion } = useSchematicRuntime();
  const { selection, setSelection } = useSchematicSelection();
  const configVersion = useRuntimeStatus(runtime.status, (s) => s.configVersion);
  const diagnosticsVersion = useRuntimeStatus(runtime.status, (s) => s.diagnosticsVersion);
  const [isCollapsed, setIsCollapsed] = useState(initialCollapsed);
  const [groupMode, setGroupMode] = useState<GroupMode>("type");
  const [showErrors, setShowErrors] = useState(true);
  const [showWarnings, setShowWarnings] = useState(true);

  // validate() walks every device and connection, so it must not re-run per
  // tick. Keyed on the runtime instance (stable for the life of the canvas)
  // plus the counters that actually change what is shown: schematicVersion
  // for topology, configVersion for pin options (inverting a pin changes the
  // result), and diagnosticsVersion, which the runtime moves only when a
  // device faults or recovers or a tick fails to settle - so the runtime
  // diagnostics (already cached on that version) are merged in for free.
  const validation = useMemo<ValidationResult>(() => {
    return mergeValidationResults(runtime.validate(), runtime.runtime.getRuntimeDiagnostics());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runtime.runtime, schematicVersion, configVersion, diagnosticsVersion]);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => !prev);
  }, []);

  // Handle clicking on an error/warning to select the device
  const handleItemClick = useCallback(
    (deviceId: DeviceId) => {
      setSelection({ type: "device", deviceId });
    },
    [setSelection]
  );

  const errorCount = validation.errors.length;
  const warningCount = validation.warnings.length;
  const totalCount = errorCount + warningCount;

  const hasIssues = totalCount > 0;
  const statusColor = errorCount > 0 ? "var(--status-error)" : warningCount > 0 ? "var(--status-warn)" : "var(--status-ok)";
  const statusText = errorCount > 0
    ? `${formatCount(errorCount, "error")}${warningCount > 0 ? `, ${formatCount(warningCount, "warning")}` : ""}`
    : warningCount > 0
      ? formatCount(warningCount, "warning")
      : "No issues";

  // Memoized because groupedItems below depends on them; fresh arrays each
  // render meant that memo never hit.
  const filteredErrors = useMemo(
    () => (showErrors ? validation.errors : []),
    [showErrors, validation]
  );
  const filteredWarnings = useMemo(
    () => (showWarnings ? validation.warnings : []),
    [showWarnings, validation]
  );
  const filteredTotal = filteredErrors.length + filteredWarnings.length;

  // Group items based on group mode
  const groupedItems = useMemo(() => {
    if (groupMode === "type") {
      return {
        type: "type" as const,
        groups: [
          { label: "Errors", items: filteredErrors, type: "error" as const },
          { label: "Warnings", items: filteredWarnings, type: "warning" as const },
        ].filter((g) => g.items.length > 0),
      };
    } else {
      // Group by device
      const deviceMap = new Map<string, { errors: ValidationError[]; warnings: ValidationWarning[] }>();

      for (const error of filteredErrors) {
        const key = error.deviceId ?? SCHEMATIC_GROUP;
        const existing = deviceMap.get(key) || { errors: [], warnings: [] };
        existing.errors.push(error);
        deviceMap.set(key, existing);
      }

      for (const warning of filteredWarnings) {
        const key = warning.deviceId ?? SCHEMATIC_GROUP;
        const existing = deviceMap.get(key) || { errors: [], warnings: [] };
        existing.warnings.push(warning);
        deviceMap.set(key, existing);
      }

      return {
        type: "device" as const,
        groups: Array.from(deviceMap.entries()).map(([deviceId, items]) => ({
          label: deviceId === SCHEMATIC_GROUP ? "Schematic" : deviceId,
          items: [...items.errors, ...items.warnings],
          errors: items.errors,
          warnings: items.warnings,
        })),
      };
    }
  }, [groupMode, filteredErrors, filteredWarnings]);

  return (
    <div
      style={{
        backgroundColor: "var(--surface-secondary)",
        borderTop: "1px solid var(--border-default)",
        flexShrink: 0,
      }}
    >
      {/* Header (always visible) */}
      <button
        onClick={toggleCollapsed}
        style={{
          width: "100%",
          padding: "8px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "transparent",
          border: "none",
          cursor: "pointer",
          color: "var(--text-primary)",
          fontSize: 13,
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {hasIssues ? <WarningIcon color={statusColor} /> : <CheckIcon color={statusColor} />}
          <span style={{ color: statusColor }}>{statusText}</span>
        </span>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
          {isCollapsed ? "▲" : "▼"}
        </span>
      </button>

      {/* Expanded content */}
      {!isCollapsed && (
        <div style={{ padding: "0 16px 12px" }}>
          {/* Toolbar: Group mode and filters */}
          {hasIssues && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 8,
                paddingBottom: 8,
                borderBottom: "1px solid var(--border-default)",
              }}
            >
              {/* Group mode toggle */}
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ fontSize: 10, color: "var(--text-muted)", marginRight: 4 }}>Group:</span>
                <button
                  aria-pressed={groupMode === "type"}
                  onClick={() => setGroupMode("type")}
                  style={{
                    padding: "2px 8px",
                    fontSize: 10,
                    backgroundColor: groupMode === "type" ? "var(--retro-cyan)" : "var(--retro-dark)",
                    color: groupMode === "type" ? ON_FILL_COLOR : "var(--text-secondary)",
                    border: "none",
                    borderRadius: 3,
                    cursor: "pointer",
                  }}
                >
                  Type
                </button>
                <button
                  aria-pressed={groupMode === "device"}
                  onClick={() => setGroupMode("device")}
                  style={{
                    padding: "2px 8px",
                    fontSize: 10,
                    backgroundColor: groupMode === "device" ? "var(--retro-cyan)" : "var(--retro-dark)",
                    color: groupMode === "device" ? ON_FILL_COLOR : "var(--text-secondary)",
                    border: "none",
                    borderRadius: 3,
                    cursor: "pointer",
                  }}
                >
                  Device
                </button>
              </div>

              {/* Show/hide filters */}
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <FilterToggle
                  label="Errors"
                  count={errorCount}
                  color="var(--status-error)"
                  isActive={showErrors}
                  onClick={() => setShowErrors(!showErrors)}
                />
                <FilterToggle
                  label="Warnings"
                  count={warningCount}
                  color="var(--status-warn)"
                  isActive={showWarnings}
                  onClick={() => setShowWarnings(!showWarnings)}
                />
              </div>
            </div>
          )}

          {/* Content area */}
          <div style={{ maxHeight: 200, overflowY: "auto" }}>
            {/* No issues message */}
            {!hasIssues && (
              <div
                style={{
                  padding: "12px 0",
                  textAlign: "center",
                  color: "var(--text-muted)",
                  fontSize: 12,
                }}
              >
                All devices and connections are valid.
              </div>
            )}

            {/* All filtered out message */}
            {hasIssues && filteredTotal === 0 && (
              <div
                style={{
                  padding: "12px 0",
                  textAlign: "center",
                  color: "var(--text-muted)",
                  fontSize: 12,
                }}
              >
                All issues are hidden. Toggle filters above to show.
              </div>
            )}

            {/* Grouped items */}
            {groupedItems.groups.map((group, groupIndex) => (
              <div key={groupIndex} style={{ marginBottom: groupIndex < groupedItems.groups.length - 1 ? 12 : 0 }}>
                {/* Group header */}
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    color: "var(--text-muted)",
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    marginBottom: 6,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {groupedItems.type === "device" ? (
                    <>
                      <span style={{ fontFamily: "monospace", color: "var(--text-primary)" }}>
                        {formatDeviceIdentifier(
                          group.label,
                          runtime.getConfig(group.label as DeviceId, "ref"),
                          runtime.runtime.getDevice(group.label as DeviceId)?.type
                        )}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        ({formatCount(isDeviceGroup(group) ? group.errors.length : 0, "error")}, {formatCount(isDeviceGroup(group) ? group.warnings.length : 0, "warning")})
                      </span>
                    </>
                  ) : (
                    <>
                      <span>{group.label}</span>
                      <span style={{ color: "var(--text-secondary)" }}>({group.items.length})</span>
                    </>
                  )}
                </div>

                {/* Items in group */}
                {!isDeviceGroup(group) ? (
                  // Type mode: render errors or warnings
                  group.items.map((item, index) => (
                    <ValidationItem
                      key={index}
                      type={group.type}
                      item={item}
                      deviceRef={item.deviceId ? runtime.getConfig<string>(item.deviceId, "ref") : undefined}
                      deviceType={item.deviceId ? runtime.runtime.getDevice(item.deviceId)?.type : undefined}
                      onClick={() => item.deviceId && handleItemClick(item.deviceId)}
                      isSelected={selection?.type === "device" && selection.deviceId === item.deviceId}
                      showDevice={true}
                    />
                  ))
                ) : (
                  // Device mode: render both errors and warnings for this device
                  <>
                    {group.errors.map((item, index) => (
                      <ValidationItem
                        key={`error-${index}`}
                        type="error"
                        item={item}
                        deviceRef={item.deviceId ? runtime.getConfig(item.deviceId, "ref") : undefined}
                        deviceType={item.deviceId ? runtime.runtime.getDevice(item.deviceId)?.type : undefined}
                        onClick={() => item.deviceId && handleItemClick(item.deviceId)}
                        isSelected={selection?.type === "device" && selection.deviceId === item.deviceId}
                        showDevice={false}
                      />
                    ))}
                    {group.warnings.map((item, index) => (
                      <ValidationItem
                        key={`warning-${index}`}
                        type="warning"
                        item={item}
                        deviceRef={item.deviceId ? runtime.getConfig(item.deviceId, "ref") : undefined}
                        deviceType={item.deviceId ? runtime.runtime.getDevice(item.deviceId)?.type : undefined}
                        onClick={() => item.deviceId && handleItemClick(item.deviceId)}
                        isSelected={selection?.type === "device" && selection.deviceId === item.deviceId}
                        showDevice={false}
                      />
                    ))}
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Filter toggle button
 */
function FilterToggle({
  label,
  count,
  color,
  isActive,
  onClick,
}: {
  label: string;
  count: number;
  color: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={isActive}
      // The chip draws a dot and a number: its kind is in its name.
      aria-label={`${label}: ${count}`}
      title={label}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        padding: "2px 6px",
        fontSize: 10,
        // A token takes no alpha digits after it: "var(--status-error)20" is no color, and the chip had no tint.
        backgroundColor: isActive ? `color-mix(in srgb, ${color} 12%, transparent)` : "var(--retro-dark)",
        color: isActive ? color : "var(--text-muted)",
        border: `1px solid ${isActive ? color : "var(--border-default)"}`,
        borderRadius: 3,
        cursor: "pointer",
        opacity: isActive ? 1 : 0.6,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          backgroundColor: isActive ? color : "var(--text-muted)",
        }}
      />
      <span>{count}</span>
    </button>
  );
}

/**
 * Warning icon component
 */
function WarningIcon({ color }: { color: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M8 1L15 14H1L8 1Z"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M8 6V9M8 11V12"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Check icon component (for no issues state)
 */
function CheckIcon({ color }: { color: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="7" stroke={color} strokeWidth="1.5" />
      <path
        d="M5 8L7 10L11 6"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Error icon component
 */
function ErrorIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="6" stroke="var(--status-error)" strokeWidth="1.5" />
      <path d="M4.5 4.5L9.5 9.5M9.5 4.5L4.5 9.5" stroke="var(--status-error)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Warning item icon component
 */
function WarningItemIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path
        d="M7 1L13 12H1L7 1Z"
        fill="none"
        stroke="var(--status-warn)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M7 5V8M7 9.5V10.5"
        stroke="var(--status-warn)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Individual validation item
 */
function ValidationItem({
  type,
  item,
  deviceRef,
  deviceType,
  onClick,
  isSelected,
  showDevice,
}: {
  type: "error" | "warning";
  item: ValidationError | ValidationWarning;
  deviceRef?: string;
  deviceType?: string;
  onClick: () => void;
  isSelected: boolean;
  showDevice: boolean;
}) {
  const isError = type === "error";
  const color = isError ? "var(--status-error)" : "var(--status-warn)";
  const bgColor = isError ? "rgba(239, 68, 68, 0.1)" : "rgba(234, 179, 8, 0.1)";
  const selectedBgColor = isError ? "rgba(239, 68, 68, 0.2)" : "rgba(234, 179, 8, 0.2)";

  return (
    <button
      onClick={onClick}
      aria-pressed={isSelected}
      style={{
        width: "100%",
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
        padding: "8px 10px",
        marginBottom: 4,
        backgroundColor: isSelected ? selectedBgColor : bgColor,
        border: "none",
        borderRadius: 4,
        borderLeft: `3px solid ${color}`,
        cursor: "pointer",
        textAlign: "left",
        transition: "background-color 0.15s ease",
      }}
    >
      <span style={{ flexShrink: 0, marginTop: 2 }}>
        {isError ? <ErrorIcon /> : <WarningItemIcon />}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 12,
            color: "var(--text-primary)",
            marginBottom: 2,
          }}
        >
          {item.message}
        </div>
        <div
          style={{
            fontSize: 11,
            color: "var(--text-muted)",
            fontFamily: "monospace",
          }}
        >
          {showDevice && item.deviceId ? `${formatDeviceIdentifier(item.deviceId, deviceRef, deviceType)} • ` : ""}{item.pinName}
        </div>
      </div>
    </button>
  );
}

export const WarningsPanel = memo(WarningsPanelComponent);
WarningsPanel.displayName = "WarningsPanel";
