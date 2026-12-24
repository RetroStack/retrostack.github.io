"use client";

/**
 * DeviceCatalogModal Component
 *
 * Modal for browsing and selecting devices to add to the schematic.
 * Organized by category with device previews.
 */

import { memo, useState, useCallback, useId, useMemo, useSyncExternalStore } from "react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import type { DeviceCategory } from "@/tools/logic/lib/types";
import { DEVICE_INDEX, getInitialLayout, type DeviceDefinition } from "@/tools/logic/lib/devices";
import { SchematicPreview } from "@/tools/logic/components/SchematicPreview";
import { createSingleDeviceSchematic } from "@/tools/logic/lib/schematic-parser";
import { getDeviceBoundsWithPins } from "@/tools/logic/lib/wire-utils";

/** Viewport breakpoints */
type ViewportSize = "mobile" | "tablet" | "desktop";

function subscribeToResize(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

function readViewportSize(): ViewportSize {
  const width = window.innerWidth;
  if (width < 640) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

/** Viewport size class; "desktop" on the server and during hydration. */
function useViewportSize(): ViewportSize {
  return useSyncExternalStore(subscribeToResize, readViewportSize, () => "desktop");
}

export interface DeviceCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectDevice: (deviceType: string) => void;
}

/** Category display names and order */
const CATEGORY_INFO: Record<DeviceCategory, { label: string; order: number }> = {
  buffers: { label: "Buffers", order: 0 },
  gates: { label: "Logic Gates", order: 1 },
  "flip-flops": { label: "Flip-Flops", order: 2 },
  sources: { label: "Sources", order: 3 },
  generators: { label: "Generators", order: 4 },
  indicators: { label: "Indicators", order: 5 },
  mux: { label: "Multiplexers", order: 6 },
  switches: { label: "Switches", order: 7 },
  passive: { label: "Passive", order: 8 },
  sheet: { label: "Sheet I/O", order: 9 },
  bus: { label: "Bus", order: 10 },
  counters: { label: "Counters", order: 11 },
  registers: { label: "Registers", order: 12 },
  arithmetic: { label: "Arithmetic", order: 13 },
  encoders: { label: "Encoders/Decoders", order: 14 },
  memory: { label: "Memory", order: 15 },
  timing: { label: "Timing", order: 16 },
  displays: { label: "Displays", order: 17 },
  inputs: { label: "Inputs", order: 18 },
  debug: { label: "Debug", order: 19 },
  "74xx": { label: "74xx Series", order: 20 },
  "74xx-gates": { label: "74xx Logic Gates", order: 21 },
  "74xx-buffers": { label: "74xx Buffers", order: 22 },
  "74xx-flip-flops": { label: "74xx Flip-Flops", order: 23 },
  "74xx-latches": { label: "74xx Latches", order: 24 },
  "74xx-counters": { label: "74xx Counters", order: 25 },
  "74xx-registers": { label: "74xx Registers", order: 26 },
  "74xx-mux": { label: "74xx Multiplexers", order: 27 },
  "74xx-encoders": { label: "74xx Encoders/Decoders", order: 28 },
  "74xx-arithmetic": { label: "74xx Arithmetic", order: 29 },
  "74xx-memory": { label: "74xx Memory", order: 30 },
  "74xx-special": { label: "74xx Special", order: 31 },
};

/** Get devices grouped by category */
function getDevicesByCategory(): Map<DeviceCategory, Array<{ type: string; definition: DeviceDefinition }>> {
  const grouped = new Map<DeviceCategory, Array<{ type: string; definition: DeviceDefinition }>>();

  for (const [type, definition] of Object.entries(DEVICE_INDEX)) {
    const category = definition.category;
    if (!grouped.has(category)) {
      grouped.set(category, []);
    }
    grouped.get(category)!.push({ type, definition });
  }

  return grouped;
}

/** Get sorted categories */
function getSortedCategories(): DeviceCategory[] {
  return Object.entries(CATEGORY_INFO)
    .sort((a, b) => a[1].order - b[1].order)
    .map(([category]) => category as DeviceCategory);
}

/**
 * DeviceCatalogModal component
 */
function DeviceCatalogModalComponent({
  isOpen,
  onClose,
  onSelectDevice,
}: DeviceCatalogModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<DeviceCategory>("buffers");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const viewportSize = useViewportSize();

  const devicesByCategory = useMemo(() => getDevicesByCategory(), []);
  const sortedCategories = useMemo(() => getSortedCategories(), []);

  // Check if a device matches the search query
  const deviceMatchesSearch = useCallback(
    (definition: DeviceDefinition): boolean => {
      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase();
      const nameMatches = definition.displayName.toLowerCase().includes(query);
      const descMatches = definition.description?.toLowerCase().includes(query) ?? false;
      return nameMatches || descMatches;
    },
    [searchQuery]
  );

  // Filter devices based on showAdvanced mode and search query
  const filteredDevicesInCategory = useMemo(() => {
    const devices = devicesByCategory.get(selectedCategory) ?? [];
    return devices.filter(({ definition }) => {
      // Check basic/advanced filter
      const passesAdvancedFilter = showAdvanced || definition.isBasic === true;
      // Check search filter
      const passesSearchFilter = deviceMatchesSearch(definition);
      return passesAdvancedFilter && passesSearchFilter;
    });
  }, [devicesByCategory, selectedCategory, showAdvanced, deviceMatchesSearch]);

  // Get categories that have visible devices (respecting both advanced and search filters)
  const visibleCategories = useMemo(() => {
    return sortedCategories.filter((category) => {
      const devices = devicesByCategory.get(category) ?? [];
      return devices.some(({ definition }) => {
        const passesAdvancedFilter = showAdvanced || definition.isBasic === true;
        const passesSearchFilter = deviceMatchesSearch(definition);
        return passesAdvancedFilter && passesSearchFilter;
      });
    });
  }, [sortedCategories, devicesByCategory, showAdvanced, deviceMatchesSearch]);

  // Auto-select the first category with matches when the search empties the current one.
  // Done during render: the condition is false again once the state has moved.
  if (searchQuery && visibleCategories.length > 0 && !visibleCategories.includes(selectedCategory)) {
    setSelectedCategory(visibleCategories[0]);
  }

  const handleDeviceClick = useCallback(
    (deviceType: string) => {
      onSelectDevice(deviceType);
      onClose();
    },
    [onSelectDevice, onClose]
  );

  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose]
  );

  const titleId = useId();
  // Tab stays inside while it is open, and the focus goes back to what opened it.
  const panelRef = useFocusTrap<HTMLDivElement>({ isActive: isOpen });
  /** Escape closes the dialog, and is kept from the page behind it; an open list inside has the key first. */
  const closeOnEscape = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if ((event.target as Element).closest('[role="listbox"], [role="menu"], [aria-expanded="true"]')) return;
    event.stopPropagation();
    onClose();
  };

  if (!isOpen) return null;

  // Responsive styles based on viewport size
  const isMobile = viewportSize === "mobile";
  const isTablet = viewportSize === "tablet";

  const modalStyles: React.CSSProperties = {
    backgroundColor: "var(--surface-secondary)",
    borderRadius: isMobile ? 0 : 8,
    width: isMobile ? "100%" : isTablet ? "95%" : "90%",
    maxWidth: isMobile ? "none" : isTablet ? 600 : 700,
    height: isMobile ? "100%" : "80vh",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    border: isMobile ? "none" : "1px solid var(--border-default)",
    // Safe area insets for iPhone
    paddingTop: isMobile ? "env(safe-area-inset-top, 0px)" : 0,
    paddingBottom: isMobile ? "env(safe-area-inset-bottom, 0px)" : 0,
  };

  const sidebarWidth = isMobile ? 100 : isTablet ? 120 : 160;
  const gridMinWidth = isMobile ? 100 : 140;

  return (
    <div
      className="device-catalog-overlay"
      onClick={handleOverlayClick}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="device-catalog-modal" style={modalStyles} onKeyDown={closeOnEscape}>
        {/* Header */}
        <div
          style={{
            padding: isMobile ? "12px 16px" : "16px 20px",
            borderBottom: "1px solid var(--border-default)",
            flexShrink: 0,
          }}
        >
          {/* Title row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <h2 id={titleId} style={{ margin: 0, fontSize: isMobile ? 16 : 18, color: "var(--text-primary)" }}>Add Device</h2>
            <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 12 : 16 }}>
              {/* Simple/Advanced toggle */}
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  cursor: "pointer",
                  fontSize: isMobile ? 12 : 13,
                  color: "var(--text-secondary)",
                }}
              >
                <span>{isMobile ? "Advanced" : "Show advanced"}</span>
                <div
                  role="switch"
                  aria-checked={showAdvanced}
                  aria-label="Show advanced"
                  tabIndex={0}
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  onKeyDown={(event) => {
                    // As a switch answers the keyboard; Space would otherwise scroll the list.
                    if (event.key !== " " && event.key !== "Enter") return;
                    event.preventDefault();
                    setShowAdvanced(!showAdvanced);
                  }}
                  style={{
                    width: 36,
                    height: 20,
                    borderRadius: 10,
                    backgroundColor: showAdvanced ? "var(--retro-cyan)" : "var(--border-strong)",
                    position: "relative",
                    cursor: "pointer",
                    transition: "background-color 0.2s",
                  }}
                >
                  <div
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: "var(--text-primary)",
                      position: "absolute",
                      top: 2,
                      left: showAdvanced ? 18 : 2,
                      transition: "left 0.2s",
                    }}
                  />
                </div>
              </label>
              <button
                onClick={onClose}
                aria-label="Close"
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text-secondary)",
                  fontSize: 24,
                  cursor: "pointer",
                  padding: 4,
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
          </div>

          {/* Search input */}
          <div style={{ position: "relative" }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search devices..."
              style={{
                width: "100%",
                padding: isMobile ? "8px 32px 8px 12px" : "10px 36px 10px 14px",
                fontSize: isMobile ? 14 : 14,
                backgroundColor: "var(--retro-dark)",
                border: "1px solid var(--border-default)",
                borderRadius: 6,
                color: "var(--text-primary)",
                outline: "none",
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                style={{
                  position: "absolute",
                  right: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: "var(--text-muted)",
                  fontSize: 18,
                  cursor: "pointer",
                  padding: 4,
                  lineHeight: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>
          {/* Category tabs (sidebar) */}
          <div
            style={{
              width: sidebarWidth,
              flexShrink: 0,
              borderRight: "1px solid var(--border-default)",
              padding: "8px 0",
              overflowY: "auto",
            }}
          >
            {visibleCategories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                style={{
                  display: "block",
                  width: "100%",
                  padding: isMobile ? "8px 10px" : "10px 16px",
                  textAlign: "left",
                  background: selectedCategory === category ? "var(--border-default)" : "none",
                  border: "none",
                  color: selectedCategory === category ? "var(--text-primary)" : "var(--text-secondary)",
                  fontSize: isMobile ? 12 : 14,
                  cursor: "pointer",
                  borderLeft:
                    selectedCategory === category ? "3px solid var(--retro-cyan)" : "3px solid transparent",
                  whiteSpace: isMobile ? "normal" : "nowrap",
                  lineHeight: 1.3,
                }}
              >
                {CATEGORY_INFO[category].label}
              </button>
            ))}

            {visibleCategories.length === 0 && (
              <div style={{ color: "var(--text-muted)", textAlign: "center", padding: 16, fontSize: 12 }}>
                No matching categories
              </div>
            )}
          </div>

          {/* Device grid */}
          <div
            style={{
              flex: 1,
              padding: isMobile ? 12 : 16,
              overflowY: "auto",
              minHeight: 0,
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(auto-fill, minmax(${gridMinWidth}px, 1fr))`,
                gap: isMobile ? 8 : 12,
              }}
            >
              {filteredDevicesInCategory.map(({ type, definition }) => (
                <DeviceCard
                  key={type}
                  type={type}
                  definition={definition}
                  onClick={() => handleDeviceClick(type)}
                  isMobile={isMobile}
                />
              ))}
            </div>

            {filteredDevicesInCategory.length === 0 && (
              <div style={{ color: "var(--text-muted)", textAlign: "center", padding: isMobile ? 24 : 32, fontSize: isMobile ? 13 : 14 }}>
                {searchQuery
                  ? "No devices match your search"
                  : showAdvanced
                    ? "No devices in this category"
                    : "No basic devices in this category. Enable 'Show advanced' to see more."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Device card in the catalog
 */
function DeviceCard({
  type,
  definition,
  onClick,
  isMobile = false,
}: {
  type: string;
  definition: DeviceDefinition;
  onClick: () => void;
  isMobile?: boolean;
}) {
  // Create a single-device schematic for preview
  const schematicData = useMemo(
    () => createSingleDeviceSchematic(type, 0, 0),
    [type]
  );

  // Calculate preview dimensions including pin extensions
  const previewDimensions = useMemo(() => {
    const layout = getInitialLayout(definition);
    const bounds = getDeviceBoundsWithPins(
      { x: 0, y: 0 },
      layout.width,
      layout.height,
      layout.pins
    );
    const padding = 20;
    return {
      width: Math.max(bounds.maxX - bounds.minX + padding * 2, 100),
      height: Math.max(bounds.maxY - bounds.minY + padding * 2, 60),
    };
  }, [definition]);

  return (
    <button
      onClick={onClick}
      style={{
        backgroundColor: "var(--retro-dark)",
        border: "1px solid var(--border-default)",
        borderRadius: 6,
        padding: isMobile ? 6 : 8,
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        gap: isMobile ? 4 : 6,
        minHeight: previewDimensions.height + (isMobile ? 32 : 50), // preview + title + description + padding
        transition: "border-color 0.2s, background-color 0.2s",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = "var(--retro-cyan)";
        e.currentTarget.style.backgroundColor = "var(--surface-secondary)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "var(--border-default)";
        e.currentTarget.style.backgroundColor = "var(--retro-dark)";
      }}
    >
      {/* Top section: Title + Preview */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: isMobile ? 4 : 6 }}>
        {/* Device name at top */}
        <span
          style={{
            color: "var(--text-primary)",
            fontSize: isMobile ? 11 : 12,
            lineHeight: 1.3,
            textAlign: "center",
          }}
        >
          {definition.displayName}
        </span>

        {/* Device preview using SchematicPreview */}
        <div
          style={{
            width: previewDimensions.width,
            height: previewDimensions.height,
            overflow: "hidden",
          }}
        >
          {schematicData ? (
            <SchematicPreview
              schematicData={schematicData}
              autoFit={true}
              fitPadding={10}
              gridSize={0}
              backgroundColor="transparent"
            />
          ) : (
            <div style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}>
              <span style={{ color: "var(--text-muted)", fontSize: 10 }}>Preview unavailable</span>
            </div>
          )}
        </div>
      </div>

      {/* Description at bottom */}
      {definition.description && !isMobile && (
        <span
          style={{
            color: "var(--text-muted)",
            fontSize: 10,
            lineHeight: 1.3,
            textAlign: "center",
          }}
        >
          {definition.description}
        </span>
      )}
    </button>
  );
}

export const DeviceCatalogModal = memo(DeviceCatalogModalComponent);
DeviceCatalogModal.displayName = "DeviceCatalogModal";
