"use client";

/**
 * TabbedBottomPanel Component
 *
 * Container with tab bar for Digital Analyzer, Truth Table, and Sheet Test panels.
 * Visible in debug mode when there are sniffers, or when there are sheet inputs.
 */

import { memo, useState, useCallback, useMemo } from "react";
import { useTabList } from "@/core/hooks/useTabList";
import { useSchematicMode, useSchematicRuntime, useSchematicDebug } from "@/tools/logic/lib/SchematicContext";
import { DigitalAnalyzer } from "@/tools/logic/components/DigitalAnalyzer";
import { TruthTablePanel } from "@/tools/logic/components/TruthTablePanel";
import { SheetTestPanel } from "@/tools/logic/components/SheetTestPanel";

type TabId = "analyzer" | "truthtable" | "sheettest";

interface Tab {
  id: TabId;
  label: string;
  /** Tab is only shown when this condition is true */
  condition?: "hasSniffers" | "hasSheetInputs";
}

const TABS: Tab[] = [
  { id: "analyzer", label: "Digital Analyzer", condition: "hasSniffers" },
  { id: "truthtable", label: "Truth Table", condition: "hasSniffers" },
  { id: "sheettest", label: "Sheet Test", condition: "hasSheetInputs" },
];

/**
 * TabbedBottomPanel component
 */
function TabbedBottomPanelComponent() {
  const { mode } = useSchematicMode();
  const { runtime, schematicVersion, configVersion } = useSchematicRuntime();
  const { sniffers } = useSchematicDebug();
  const [activeTab, setActiveTab] = useState<TabId>("analyzer");
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleTabClick = useCallback((tabId: TabId) => {
    setActiveTab(tabId);
  }, []);

  const snifferCount = sniffers.size;
  const hasSniffers = snifferCount > 0;

  // Check for sheet input devices. The runtime is one object, changed in
  // place: the two versions are what move when a device is placed or removed
  // or a sheet is loaded. Keyed on the object alone this was worked out once,
  // and placing a Sheet Input on a sheet without one never brought the tab.
  const sheetInputs = useMemo(() => {
    return runtime.runtime.getSheetInputDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runtime.runtime, schematicVersion, configVersion]);
  const hasSheetInputs = sheetInputs.length > 0;

  // Filter tabs based on conditions
  const visibleTabs = useMemo(() => {
    return TABS.filter((tab) => {
      if (!tab.condition) return true;
      if (tab.condition === "hasSniffers") return hasSniffers;
      if (tab.condition === "hasSheetInputs") return hasSheetInputs;
      return true;
    });
  }, [hasSniffers, hasSheetInputs]);

  // Auto-select first visible tab if current tab is not visible
  const effectiveActiveTab = useMemo(() => {
    if (visibleTabs.some((tab) => tab.id === activeTab)) {
      return activeTab;
    }
    return visibleTabs[0]?.id ?? "analyzer";
  }, [visibleTabs, activeTab]);

  const { tabListProps, getTabProps, getPanelProps } = useTabList({
    tabs: visibleTabs,
    activeTab: effectiveActiveTab,
    onSelect: (id) => setActiveTab(id as TabId),
  });

  // Show in debug mode with sniffers, OR when there are sheet inputs
  const shouldShow = (mode === "debug" && hasSniffers) || hasSheetInputs;

  if (!shouldShow || visibleTabs.length === 0) {
    // Return empty div to maintain component tree stability
    return <div style={{ display: "none" }} />;
  }

  return (
    <div style={styles.container}>
      {/* Tab bar header */}
      <div style={styles.header}>
        <div {...tabListProps} aria-label="Bottom panel" style={styles.tabBar}>
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              {...getTabProps(tab.id)}
              onClick={() => handleTabClick(tab.id)}
              style={{
                ...styles.tab,
                ...(effectiveActiveTab === tab.id ? styles.activeTab : {}),
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          style={styles.collapseButton}
          title={isCollapsed ? "Expand" : "Collapse"}
        >
          {isCollapsed ? "▼" : "▲"}
        </button>
      </div>

      {/* Tab content */}
      {!isCollapsed && effectiveActiveTab !== "sheettest" && (
        <div {...getPanelProps(effectiveActiveTab)} style={styles.content}>
          {effectiveActiveTab === "analyzer" && <DigitalAnalyzerContent />}
          {effectiveActiveTab === "truthtable" && <TruthTablePanel />}
        </div>
      )}
      {/* The Sheet Test stays mounted while its tab is offered, shown or not:
          the script and the log are its own, and a look at another tab or a
          collapse of the panel used to throw them away. */}
      {hasSheetInputs && (
        <div {...getPanelProps("sheettest")} style={!isCollapsed && effectiveActiveTab === "sheettest" ? styles.content : { display: "none" }}>
          <SheetTestPanel />
        </div>
      )}
    </div>
  );
}

/**
 * Digital Analyzer content (embedded mode without its own header)
 */
function DigitalAnalyzerContent() {
  return <DigitalAnalyzer embedded />;
}

const styles = {
  container: {
    backgroundColor: "var(--surface-secondary)",
    borderTop: "1px solid var(--border-default)",
    display: "flex",
    flexDirection: "column" as const,
    flexShrink: 0,
    maxHeight: 300,
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "var(--retro-dark)",
    borderBottom: "1px solid var(--border-default)",
  },
  tabBar: {
    display: "flex",
  },
  tab: {
    padding: "8px 16px",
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
  collapseButton: {
    background: "none",
    border: "none",
    color: "var(--text-secondary)",
    cursor: "pointer",
    padding: "8px 12px",
    fontSize: 12,
  },
  content: {
    flex: 1,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column" as const,
    maxHeight: 250,
  },
};

export const TabbedBottomPanel = memo(TabbedBottomPanelComponent);
TabbedBottomPanel.displayName = "TabbedBottomPanel";
