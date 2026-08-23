"use client";

/**
 * DeviceListPanel Component
 *
 * Panel showing a list of all devices with their connections.
 * - Click device to select (with shift/ctrl support for multi-select)
 * - Expand device to see connections
 * - Click connection to highlight connected pins in orange
 */

import { memo, useState, useCallback, useRef, useMemo } from "react";
import type { DeviceId, HighlightedConnection } from "@/tools/logic/lib/types";
import { useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { formatDeviceId, formatDeviceIdentifier } from "@/tools/logic/lib/utils";

/**
 * DeviceListPanel component
 */
function DeviceListPanelComponent() {
  const { runtime } = useSchematicRuntime();
  const { selection, setSelection, addToSelection, removeFromSelection, isDeviceSelected, highlightedConnection, setHighlightedConnection } = useSchematicSelection();

  // Track manually expanded devices (via the expand button)
  const [manuallyExpandedDevices, setManuallyExpandedDevices] = useState<Set<string>>(new Set());

  // Track auto-expanded device (via clicking the device row) - only one at a time
  const [autoExpandedDevice, setAutoExpandedDevice] = useState<string | null>(null);

  // Track last clicked device for shift-select range
  const lastClickedDeviceRef = useRef<DeviceId | null>(null);

  // Get all devices
  const allDevices = Array.from(runtime.runtime.getAllDevices());

  // Get all connections from the runtime (memoized)
  const allConnections = useMemo(() => {
    return runtime.runtime.getConnections();
  }, [runtime.runtime]);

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
    (deviceId: DeviceId, e: React.MouseEvent) => {
      e.stopPropagation();

      const currentDevices = allDevices;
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

          // Add all devices in range to selection
          for (const id of rangeDevices) {
            if (!isDeviceSelected(id)) {
              addToSelection(id);
            }
          }
        }
      } else if (e.ctrlKey || e.metaKey) {
        // Ctrl/Cmd-click: Toggle this device in selection
        if (isDeviceSelected(deviceId)) {
          removeFromSelection(deviceId);
        } else {
          addToSelection(deviceId);
        }
        lastClickedDeviceRef.current = deviceId;
      } else {
        // Normal click: Replace selection with this device
        setSelection({ type: "device", deviceId });
        lastClickedDeviceRef.current = deviceId;
      }
    },
    [allDevices, isDeviceSelected, addToSelection, removeFromSelection, setSelection, getDeviceConnections, manuallyExpandedDevices]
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
    (connection: { from: { deviceId: string; pinName: string }; to: { deviceId: string; pinName: string } }, e: React.MouseEvent) => {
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

  if (allDevices.length === 0) {
    return <div style={styles.empty}>No devices</div>;
  }

  return (
    <div style={styles.container} onClick={handlePanelClick}>
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span>Devices</span>
          <span style={styles.count}>{allDevices.length}</span>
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
        {allDevices.map((deviceId) => {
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
                  borderLeft: isSelected ? "2px solid #3b82f6" : "2px solid transparent",
                }}
              >
                {/* Expand button */}
                <button
                  onClick={(e) => handleToggleExpand(deviceId, e)}
                  style={styles.expandButton}
                >
                  {connections.length > 0 ? (isExpanded ? "▼" : "▶") : " "}
                </button>

                {/* Device info */}
                <div style={styles.deviceInfo}>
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
                        onClick={(e) => handleConnectionClick(conn, e)}
                        style={{
                          ...styles.connectionRow,
                          backgroundColor: isHighlighted ? "rgba(249, 115, 22, 0.2)" : "transparent",
                          borderLeft: isHighlighted ? "2px solid #f97316" : "2px solid transparent",
                        }}
                      >
                        <span style={{
                          ...styles.connectionPin,
                          color: isHighlighted ? "#f97316" : "#e2e8f0",
                        }}>
                          {formatDeviceId(conn.from.deviceId, fromRef)}.{conn.from.pinName}
                        </span>
                        <span style={styles.connectionArrow}>→</span>
                        <span style={{
                          ...styles.connectionPin,
                          color: isHighlighted ? "#f97316" : "#e2e8f0",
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
  );
}

/** Styles */
const styles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    height: "100%",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 11,
    fontWeight: 600,
    color: "#64748b",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    marginBottom: 8,
    paddingBottom: 6,
    borderBottom: "1px solid #334155",
  },
  count: {
    fontSize: 10,
    color: "#94a3b8",
    backgroundColor: "#0f172a",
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
    color: "#f97316",
    backgroundColor: "transparent",
    border: "1px solid #f97316",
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
    color: "#64748b",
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
    color: "#64748b",
    backgroundColor: "transparent",
    border: "none",
    cursor: "pointer",
    padding: 0,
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
    color: "#e2e8f0",
    fontFamily: "monospace",
    fontWeight: 500,
  },
  deviceType: {
    fontSize: 10,
    color: "#64748b",
  },
  connectionBadge: {
    fontSize: 10,
    color: "#94a3b8",
    backgroundColor: "#0f172a",
    padding: "2px 6px",
    borderRadius: 8,
    minWidth: 20,
    textAlign: "center" as const,
  },
  connectionsList: {
    marginLeft: 24,
    marginTop: 4,
    marginBottom: 4,
    borderLeft: "1px solid #334155",
    paddingLeft: 8,
  },
  connectionRow: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    padding: "4px 8px",
    fontSize: 10,
    color: "#94a3b8",
    fontFamily: "monospace",
    borderRadius: 3,
    cursor: "pointer",
    transition: "all 0.15s ease",
    backgroundColor: "transparent",
  },
  connectionPin: {
    color: "#e2e8f0",
  },
  connectionArrow: {
    color: "#f97316",
    fontWeight: "bold",
  },
};

// Add hover styles via inline style override
const connectionRowHover = {
  backgroundColor: "rgba(249, 115, 22, 0.1)",
  color: "#f97316",
};

export const DeviceListPanel = memo(DeviceListPanelComponent);
DeviceListPanel.displayName = "DeviceListPanel";
