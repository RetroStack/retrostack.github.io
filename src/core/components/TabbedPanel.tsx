/**
 * Tabbed Panel Component
 *
 * A reusable tabbed interface for organizing content into multiple sections.
 * Used inside modals to consolidate related functionality.
 *
 * Features:
 * - Keyboard navigation (arrow keys, Home/End)
 * - ARIA-compliant tab pattern
 * - Controlled and uncontrolled modes
 * - Custom tab styling
 *
 * @module components/ui/TabbedPanel
 */
"use client";

import { useState, useCallback } from "react";
import { useTabList } from "@/core/hooks/useTabList";

export interface TabDefinition {
  /** Unique identifier for the tab */
  id: string;
  /** Display label for the tab */
  label: string;
  /** Optional icon to display before the label */
  icon?: React.ReactNode;
  /** Tab content */
  content: React.ReactNode;
  /** Whether the tab is disabled */
  disabled?: boolean;
}

export interface TabbedPanelProps {
  /** Array of tab definitions */
  tabs: TabDefinition[];
  /** Currently active tab ID (controlled mode) */
  activeTab?: string;
  /** Callback when tab changes */
  onTabChange?: (tabId: string) => void;
  /** Default active tab ID (uncontrolled mode) */
  defaultTab?: string;
  /** Additional CSS classes for the container */
  className?: string;
  /** Tab bar position */
  tabPosition?: "top" | "left";
}

/**
 * Tabbed panel with keyboard navigation and ARIA support
 */
export function TabbedPanel({
  tabs,
  activeTab: controlledActiveTab,
  onTabChange,
  defaultTab,
  className = "",
  tabPosition = "top",
}: TabbedPanelProps) {
  const [internalActiveTab, setInternalActiveTab] = useState(defaultTab ?? tabs[0]?.id ?? "");

  // Use controlled or uncontrolled mode
  const activeTab = controlledActiveTab ?? internalActiveTab;

  const handleTabChange = useCallback(
    (tabId: string) => {
      if (controlledActiveTab === undefined) {
        setInternalActiveTab(tabId);
      }
      onTabChange?.(tabId);
    },
    [controlledActiveTab, onTabChange]
  );

  const { tabListProps, getTabProps, getPanelProps } = useTabList({
    tabs,
    activeTab,
    onSelect: handleTabChange,
    orientation: tabPosition === "top" ? "horizontal" : "vertical",
  });

  // Find active tab content
  const activeTabContent = tabs.find((tab) => tab.id === activeTab)?.content;

  const isHorizontal = tabPosition === "top";

  return (
    <div className={`flex ${isHorizontal ? "flex-col" : "flex-row"} ${className}`}>
      {/* Tab List */}
      <div
        {...tabListProps}
        className={`
          flex ${isHorizontal ? "flex-row border-b" : "flex-col border-r"}
          border-retro-grid/30 bg-retro-navy/30
          ${isHorizontal ? "gap-1 px-2" : "gap-1 py-2"}
        `}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            {...getTabProps(tab.id)}
            disabled={tab.disabled}
            onClick={() => handleTabChange(tab.id)}
            className={`
              flex items-center gap-2 px-4 py-2 text-sm font-medium
              transition-colors rounded-t-lg
              ${isHorizontal ? "" : "rounded-t-none rounded-l-lg"}
              ${
                activeTab === tab.id
                  ? "bg-retro-dark text-retro-cyan border-b-2 border-retro-cyan -mb-px"
                  : "text-gray-400 hover:text-gray-200 hover:bg-retro-dark/50"
              }
              ${tab.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
            `}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panel */}
      <div {...getPanelProps(activeTab)} className="flex-1 min-h-0">
        {activeTabContent}
      </div>
    </div>
  );
}
