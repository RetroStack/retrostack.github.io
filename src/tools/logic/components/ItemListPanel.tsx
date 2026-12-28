"use client";

/**
 * ItemListPanel Component
 *
 * Panel showing a list of all items (devices and decorations) with filtering.
 * - Full-text filter at top filters both sections
 * - Click device to select (with shift/ctrl support for multi-select)
 * - Expand device to see connections
 * - Click connection to highlight connected pins in orange
 * - Click decoration to select it in the schematic
 */

import { memo, useState, useCallback, useEffect, useRef, useMemo } from "react";
import type { DeviceId, DecorationId, Decoration, DecorationType } from "@/tools/logic/lib/types";
import { useSchematicRuntime, useSchematicDocument, useSchematicSelection, useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { DECORATION_GEOMETRY, getDecorationGeometry } from "@/tools/logic/lib/decoration-geometry";
import { formatDeviceId, formatDeviceIdentifier } from "@/tools/logic/lib/utils";

/**
 * Get display name for a decoration
 */
function getDecorationDisplayName(decoration: Decoration): string {
  switch (decoration.type) {
    case "text":
      // Show first 20 chars of text content
      const text = decoration.text.substring(0, 20);
      return text.length < decoration.text.length ? `"${text}..."` : `"${text}"`;
    case "image":
      return decoration.filename || "Image";
    default:
      return getDecorationGeometry(decoration).label;
  }
}

/**
 * Get type label for a decoration
 */
function getDecorationTypeLabel(decoration: Decoration): string {
  return getDecorationGeometry(decoration).label;
}

/**
 * ItemListPanel component
 */
function ItemListPanelComponent() {
  const { runtime, schematicVersion } = useSchematicRuntime();
  const { decorations } = useSchematicDocument();
  const { selection, setSelection, selectWith, isDeviceSelected, isDecorationSelected, highlightedConnection, setHighlightedConnection } = useSchematicSelection();

  // Filter state
  const [filterText, setFilterText] = useState("");

  // Track manually expanded devices (via the expand button)
  const [manuallyExpandedDevices, setManuallyExpandedDevices] = useState<Set<string>>(new Set());

  // Track auto-expanded device (via clicking the device row) - only one at a time
  const [autoExpandedDevice, setAutoExpandedDevice] = useState<string | null>(null);

  // Track last clicked device for shift-select range
  const lastClickedDeviceRef = useRef<DeviceId | null>(null);

  // All three are kept by device id, and a new or an opened sheet starts its
  // ids again: its D0 came up open because the last sheet's D0 had been.
  const { documentsReplaced } = useSchematicFile();
  const [shownDocument, setShownDocument] = useState(documentsReplaced);
  if (shownDocument !== documentsReplaced) {
    setShownDocument(documentsReplaced);
    setManuallyExpandedDevices(new Set());
    setAutoExpandedDevice(null);
  }
  useEffect(() => {
    lastClickedDeviceRef.current = null;
  }, [documentsReplaced]);

  // Get all devices
  const allDevices = Array.from(runtime.runtime.getAllDevices());

  // Get all decorations as array
  const allDecorations = useMemo(() => Array.from(decorations.values()), [decorations]);

  // Filter devices based on filter text
  const filteredDevices = useMemo(() => {
    if (!filterText.trim()) return allDevices;
    const lowerFilter = filterText.toLowerCase();
    return allDevices.filter((deviceId) => {
      const device = runtime.runtime.getDevice(deviceId);
      if (!device) return false;
      const deviceRef = runtime.getConfig<string>(deviceId, "ref") || "";
      // Match against device ID, type, or ref
      return (
        deviceId.toLowerCase().includes(lowerFilter) ||
        device.type.toLowerCase().includes(lowerFilter) ||
        deviceRef.toLowerCase().includes(lowerFilter)
      );
    });
  }, [allDevices, filterText, runtime]);

  // Filter decorations based on filter text
  const filteredDecorations = useMemo(() => {
    if (!filterText.trim()) return allDecorations;
    const lowerFilter = filterText.toLowerCase();
    return allDecorations.filter((decoration) => {
      // Match against decoration ID, type, or content (for text decorations)
      const displayName = getDecorationDisplayName(decoration).toLowerCase();
      return (
        decoration.id.toLowerCase().includes(lowerFilter) ||
        decoration.type.toLowerCase().includes(lowerFilter) ||
        displayName.includes(lowerFilter)
      );
    });
  }, [allDecorations, filterText]);

  // Get all connections from the runtime (memoized)
  // The runtime is one object, changed in place; the schematic version is
  // what moves when a wire is drawn or removed. Keyed on the object alone
  // the list was the connections the panel first saw.
  const allConnections = useMemo(() => {
    return runtime.runtime.getConnections();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runtime.runtime, schematicVersion]);

  // Get connections for a device
  const getDeviceConnections = useCallback(
    (deviceId: DeviceId): { from: { deviceId: string; pinName: string }; to: { deviceId: string; pinName: string } }[] => {
      return allConnections.filter(
        (conn) => conn.from.deviceId === deviceId || conn.to.deviceId === deviceId
      );
    },
    [allConnections]
  );

  // Handle device click
  const handleDeviceClick = useCallback(
    (deviceId: DeviceId, e: RowPress) => {
      e.stopPropagation();

      const currentDevices = filteredDevices;
      const clickedIndex = currentDevices.indexOf(deviceId);

      // Auto-expand the clicked device (if it has connections and isn't manually expanded)
      // Close previous auto-expanded device
      const connections = getDeviceConnections(deviceId);
      if (connections.length > 0 && !manuallyExpandedDevices.has(deviceId)) {
        setAutoExpandedDevice(deviceId);
      } else if (connections.length === 0) {
        // If clicking a device with no connections, clear auto-expand
        setAutoExpandedDevice(null);
      } else {
        // If clicking a manually expanded device, clear auto-expand (it's already expanded)
        setAutoExpandedDevice(null);
      }

      if (e.shiftKey && lastClickedDeviceRef.current) {
        // Shift-click: Select range from last clicked to current
        const lastIndex = currentDevices.indexOf(lastClickedDeviceRef.current);
        if (lastIndex !== -1 && clickedIndex !== -1) {
          const startIndex = Math.min(lastIndex, clickedIndex);
          const endIndex = Math.max(lastIndex, clickedIndex);
          const rangeDevices = currentDevices.slice(startIndex, endIndex + 1);

          // Add all devices in range to selection, in one update: one call
          // a device, each built on the selection of this render, left the
          // last device alone beside what was selected
          selectWith(
            rangeDevices.map((id) => ({ type: "device", deviceId: id })),
            "add"
          );
        }
      } else if (e.ctrlKey || e.metaKey) {
        // Ctrl/Cmd-click: Toggle this device in selection
        selectWith([{ type: "device", deviceId }], "toggle");
        lastClickedDeviceRef.current = deviceId;
      } else {
        // Normal click: Replace selection with this device
        setSelection({ type: "device", deviceId });
        lastClickedDeviceRef.current = deviceId;
      }
    },
    [filteredDevices, selectWith, setSelection, getDeviceConnections, manuallyExpandedDevices]
  );

  // Handle decoration click
  const handleDecorationClick = useCallback(
    (decorationId: DecorationId, e: RowPress) => {
      e.stopPropagation();
      setSelection({ type: "decoration", decorationId });
    },
    [setSelection]
  );

  // Handle expand/collapse toggle (explicit via button)
  const handleToggleExpand = useCallback((deviceId: DeviceId, e: React.MouseEvent) => {
    e.stopPropagation();

    // Clear auto-expand for this device since user is manually controlling it
    if (autoExpandedDevice === deviceId) {
      setAutoExpandedDevice(null);
    }

    setManuallyExpandedDevices((prev) => {
      const next = new Set(prev);
      if (next.has(deviceId)) {
        next.delete(deviceId);
      } else {
        next.add(deviceId);
      }
      return next;
    });
  }, [autoExpandedDevice]);

  // Check if a connection is currently highlighted
  const isConnectionHighlighted = useCallback(
    (conn: { from: { deviceId: string; pinName: string }; to: { deviceId: string; pinName: string } }): boolean => {
      if (!highlightedConnection) return false;
      return (
        highlightedConnection.fromPin.deviceId === conn.from.deviceId &&
        highlightedConnection.fromPin.pinName === conn.from.pinName &&
        highlightedConnection.toPin.deviceId === conn.to.deviceId &&
        highlightedConnection.toPin.pinName === conn.to.pinName
      );
    },
    [highlightedConnection]
  );

  // Handle connection click (toggle highlight)
  const handleConnectionClick = useCallback(
    (connection: { from: { deviceId: string; pinName: string }; to: { deviceId: string; pinName: string } }, e: RowPress) => {
      e.stopPropagation();
      // If already highlighted, clear it; otherwise set it
      if (isConnectionHighlighted(connection)) {
        setHighlightedConnection(null);
      } else {
        setHighlightedConnection({
          fromPin: { deviceId: connection.from.deviceId as DeviceId, pinName: connection.from.pinName },
          toPin: { deviceId: connection.to.deviceId as DeviceId, pinName: connection.to.pinName },
        });
      }
    },
    [setHighlightedConnection, isConnectionHighlighted]
  );

  // Clear connection highlight when clicking elsewhere
  const handlePanelClick = useCallback(() => {
    setHighlightedConnection(null);
  }, [setHighlightedConnection]);

  // Handle clear highlight click (button in header)
  const handleClearHighlight = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setHighlightedConnection(null);
  }, [setHighlightedConnection]);

  // Handle filter change
  const handleFilterChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFilterText(e.target.value);
  }, []);

  // Handle clear filter
  const handleClearFilter = useCallback(() => {
    setFilterText("");
  }, []);

  const hasItems = allDevices.length > 0 || allDecorations.length > 0;
  const hasFilteredItems = filteredDevices.length > 0 || filteredDecorations.length > 0;

  if (!hasItems) {
    return <div style={styles.empty}>No items</div>;
  }

  return (
    <div style={styles.container} onClick={handlePanelClick}>
      {/* Filter input */}
      <div style={styles.filterContainer}>
        <input
          type="text"
          value={filterText}
          onChange={handleFilterChange}
          placeholder="Filter items..."
          aria-label="Filter items"
          style={styles.filterInput}
        />
        {filterText && (
          <button
            onClick={handleClearFilter}
            style={styles.clearFilterButton}
            title="Clear filter"
            aria-label="Clear filter"
          >
            ×
          </button>
        )}
      </div>

      {!hasFilteredItems && filterText && (
        <div style={styles.noResults}>No items match &quot;{filterText}&quot;</div>
      )}

      {/* Devices section */}
      {filteredDevices.length > 0 && (
        <div style={styles.section}>
          <div style={styles.header}>
            <div style={styles.headerLeft}>
              <span>Devices</span>
              <span style={styles.count}>{filteredDevices.length}</span>
            </div>
            {highlightedConnection && (
              <button
                onClick={handleClearHighlight}
                style={styles.clearButton}
                title="Clear highlighted connection"
              >
                Clear
              </button>
            )}
          </div>

          <div style={styles.list}>
            {filteredDevices.map((deviceId) => {
              const device = runtime.runtime.getDevice(deviceId);
              if (!device) return null;

              const isSelected = isDeviceSelected(deviceId);
              const connections = getDeviceConnections(deviceId);
              // Device is expanded if manually expanded OR auto-expanded
              const isExpanded = manuallyExpandedDevices.has(deviceId) || autoExpandedDevice === deviceId;

              const deviceRef = runtime.getConfig<string>(deviceId, "ref");

              return (
                <div key={deviceId} style={styles.deviceItem}>
                  {/* Device row */}
                  <div
                    onClick={(e) => handleDeviceClick(deviceId, e)}
                    style={{
                      ...styles.deviceRow,
                      backgroundColor: isSelected ? "rgba(59, 130, 246, 0.2)" : "transparent",
                      borderLeft: isSelected ? "2px solid var(--retro-cyan)" : "2px solid transparent",
                    }}
                  >
                    {/* Expand button */}
                    <button
                      onClick={(e) => handleToggleExpand(deviceId, e)}
                      style={styles.expandButton}
                    >
                      {connections.length > 0 ? (isExpanded ? "▼" : "▶") : " "}
                    </button>

                    {/* Device info. The row holds the expand button, so this is what takes the keys for it. */}
                    <div style={styles.deviceInfo} data-item-row="device" {...rowButton(isSelected, (e) => handleDeviceClick(deviceId, e))}>
                      <span style={styles.deviceId}>{formatDeviceIdentifier(deviceId, deviceRef, device.type)}</span>
                    </div>

                    {/* Connection count badge */}
                    {connections.length > 0 && (
                      <span style={styles.connectionBadge}>{connections.length}</span>
                    )}
                  </div>

                  {/* Connections list (when expanded) */}
                  {isExpanded && connections.length > 0 && (
                    <div style={styles.connectionsList}>
                      {connections.map((conn, index) => {
                        const isHighlighted = isConnectionHighlighted(conn);
                        const fromRef = runtime.getConfig<string>(conn.from.deviceId as DeviceId, "ref");
                        const toRef = runtime.getConfig<string>(conn.to.deviceId as DeviceId, "ref");
                        return (
                          <div
                            key={index}
                            data-item-row="connection"
                            {...rowButton(isHighlighted, (e) => handleConnectionClick(conn, e))}
                            onClick={(e) => handleConnectionClick(conn, e)}
                            style={{
                              ...styles.connectionRow,
                              backgroundColor: isHighlighted ? "rgba(249, 115, 22, 0.2)" : "transparent",
                              borderLeft: isHighlighted ? "2px solid var(--status-warn)" : "2px solid transparent",
                            }}
                          >
                            <span style={{
                              ...styles.connectionPin,
                              color: isHighlighted ? "var(--status-warn)" : "var(--text-primary)",
                            }}>
                              {formatDeviceId(conn.from.deviceId, fromRef)}.{conn.from.pinName}
                            </span>
                            <span style={styles.connectionArrow}>→</span>
                            <span style={{
                              ...styles.connectionPin,
                              color: isHighlighted ? "var(--status-warn)" : "var(--text-primary)",
                            }}>
                              {formatDeviceId(conn.to.deviceId, toRef)}.{conn.to.pinName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Decorations section */}
      {filteredDecorations.length > 0 && (
        <div style={styles.section}>
          <div style={styles.header}>
            <div style={styles.headerLeft}>
              <span>Decorations</span>
              <span style={styles.count}>{filteredDecorations.length}</span>
            </div>
          </div>

          <div style={styles.list}>
            {filteredDecorations.map((decoration) => {
              const isSelected = isDecorationSelected(decoration.id);

              return (
                <div key={decoration.id} style={styles.deviceItem}>
                  <div
                    data-item-row="decoration"
                    {...rowButton(isSelected, (e) => handleDecorationClick(decoration.id, e))}
                    onClick={(e) => handleDecorationClick(decoration.id, e)}
                    style={{
                      ...styles.deviceRow,
                      backgroundColor: isSelected ? "rgba(59, 130, 246, 0.2)" : "transparent",
                      borderLeft: isSelected ? "2px solid var(--retro-cyan)" : "2px solid transparent",
                    }}
                  >
                    {/* Decoration type icon */}
                    <span style={styles.decorationIcon}>
                      {getDecorationIcon(decoration.type)}
                    </span>

                    {/* Decoration info */}
                    <div style={styles.deviceInfo}>
                      <span style={styles.deviceId}>{getDecorationDisplayName(decoration)}</span>
                      <span style={styles.decorationType}>{decoration.id}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** A click on a row, or the key that stands for one. A row's handlers read the modifiers and stop it there. */
type RowPress = React.MouseEvent | React.KeyboardEvent;

/**
 * What makes a row of the list a button for the keyboard: a stop for Tab,
 * Enter and Space for a press, and whether it is the one chosen. The rows
 * were divs that took a click and no key.
 */
function rowButton(pressed: boolean, press: (event: React.KeyboardEvent) => void) {
  return {
    role: "button",
    tabIndex: 0,
    "aria-pressed": pressed,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      // Space would scroll the list.
      event.preventDefault();
      press(event);
    },
  } as const;
}

/**
 * Get icon for decoration type
 */
function getDecorationIcon(type: DecorationType): string {
  return DECORATION_GEOMETRY[type].icon;
}

/** Styles */
const styles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    height: "100%",
    gap: 12,
  },
  filterContainer: {
    position: "relative" as const,
    display: "flex",
    alignItems: "center",
  },
  filterInput: {
    width: "100%",
    padding: "8px 28px 8px 10px",
    fontSize: 12,
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--border-default)",
    borderRadius: 6,
    color: "var(--text-primary)",
    outline: "none",
  },
  clearFilterButton: {
    position: "absolute" as const,
    right: 6,
    top: "50%",
    transform: "translateY(-50%)",
    width: 18,
    height: 18,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 14,
    color: "var(--text-muted)",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
    borderRadius: 4,
    padding: 0,
  },
  noResults: {
    color: "var(--text-muted)",
    fontSize: 12,
    textAlign: "center" as const,
    padding: "12px 0",
    fontStyle: "italic" as const,
  },
  section: {
    display: "flex",
    flexDirection: "column" as const,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    marginBottom: 8,
    paddingBottom: 6,
    borderBottom: "1px solid var(--border-default)",
  },
  count: {
    fontSize: 10,
    color: "var(--text-secondary)",
    backgroundColor: "var(--retro-dark)",
    padding: "2px 6px",
    borderRadius: 10,
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  clearButton: {
    fontSize: 10,
    color: "var(--status-warn)",
    backgroundColor: "transparent",
    border: "1px solid var(--status-warn)",
    borderRadius: 4,
    padding: "2px 8px",
    cursor: "pointer",
    textTransform: "none" as const,
    fontWeight: 500,
    transition: "all 0.15s ease",
  },
  list: {
    flex: 1,
    overflowY: "auto" as const,
  },
  empty: {
    color: "var(--text-muted)",
    fontSize: 13,
    textAlign: "center" as const,
    padding: 20,
  },
  deviceItem: {
    marginBottom: 2,
  },
  deviceRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 8px",
    borderRadius: 4,
    cursor: "pointer",
    transition: "background-color 0.15s ease",
  },
  expandButton: {
    width: 16,
    height: 16,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 8,
    color: "var(--text-muted)",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
    padding: 0,
  },
  decorationIcon: {
    width: 16,
    height: 16,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 12,
    color: "var(--text-secondary)",
  },
  deviceInfo: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    gap: 2,
    minWidth: 0,
  },
  deviceId: {
    fontSize: 12,
    color: "var(--text-primary)",
    fontFamily: "monospace",
    fontWeight: 500,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap" as const,
  },
  decorationType: {
    fontSize: 10,
    color: "var(--text-muted)",
    fontFamily: "monospace",
  },
  connectionBadge: {
    fontSize: 10,
    color: "var(--text-secondary)",
    backgroundColor: "var(--retro-dark)",
    padding: "2px 6px",
    borderRadius: 8,
    minWidth: 20,
    textAlign: "center" as const,
  },
  connectionsList: {
    marginLeft: 24,
    marginTop: 4,
    marginBottom: 4,
    borderLeft: "1px solid var(--border-default)",
    paddingLeft: 8,
  },
  connectionRow: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    padding: "4px 8px",
    fontSize: 10,
    color: "var(--text-secondary)",
    fontFamily: "monospace",
    borderRadius: 3,
    cursor: "pointer",
    transition: "all 0.15s ease",
    backgroundColor: "transparent",
  },
  connectionPin: {
    color: "var(--text-primary)",
  },
  connectionArrow: {
    color: "var(--status-warn)",
    fontWeight: "bold",
  },
};

export const ItemListPanel = memo(ItemListPanelComponent);
ItemListPanel.displayName = "ItemListPanel";
