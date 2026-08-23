"use client";

/**
 * CollapsibleSidebar Component
 *
 * A collapsible wrapper for sidebar content (like PropertyPanel).
 * Features:
 * - Toggle button on the edge (left or right depending on position)
 * - Smooth slide animation
 * - Touch-friendly (44px minimum touch targets)
 */

import { memo, useState, useCallback, type ReactNode } from "react";

export interface CollapsibleSidebarProps {
  /** Content to display in the sidebar */
  children: ReactNode;
  /** Initial collapsed state (default: false) */
  defaultCollapsed?: boolean;
  /** Width of the sidebar when expanded (default: 260) */
  width?: number;
  /** Position of the sidebar (default: "right") */
  position?: "left" | "right";
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void;
}

/**
 * CollapsibleSidebar component
 */
function CollapsibleSidebarComponent({
  children,
  defaultCollapsed = false,
  width = 260,
  position = "right",
  onCollapsedChange,
}: CollapsibleSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  const handleToggle = useCallback(() => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    onCollapsedChange?.(newState);
  }, [isCollapsed, onCollapsedChange]);

  const isLeft = position === "left";

  // Calculate toggle button position
  const togglePosition = isLeft
    ? { right: isCollapsed ? 0 : -20, left: undefined }
    : { left: isCollapsed ? 0 : -20, right: undefined };

  // Calculate border radius based on position
  const borderRadius = isLeft
    ? isCollapsed ? "4px 0 0 4px" : "0 4px 4px 0"
    : isCollapsed ? "0 4px 4px 0" : "4px 0 0 4px";

  // Calculate border style based on position
  const borderStyle = isLeft
    ? { borderLeft: isCollapsed ? "1px solid #334155" : "none", borderRight: "1px solid #334155" }
    : { borderRight: isCollapsed ? "1px solid #334155" : "none", borderLeft: "1px solid #334155" };

  // Arrow rotation for expand/collapse
  const arrowRotation = isLeft
    ? isCollapsed ? "rotate(0deg)" : "rotate(180deg)"
    : isCollapsed ? "rotate(180deg)" : "rotate(0deg)";

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexShrink: 0,
      }}
    >
      {/* Toggle button */}
      <button
        onClick={handleToggle}
        title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        style={{
          position: "absolute",
          ...togglePosition,
          top: "50%",
          transform: "translateY(-50%)",
          width: 20,
          height: 44,
          backgroundColor: "#1e293b",
          border: "1px solid #334155",
          ...borderStyle,
          borderRadius,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 10,
          transition: "left 0.2s ease, right 0.2s ease, background-color 0.15s ease",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = "#334155";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = "#1e293b";
        }}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          style={{
            transform: arrowRotation,
            transition: "transform 0.2s ease",
          }}
        >
          <path
            d="M8 2L4 6L8 10"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Sidebar content */}
      <div
        style={{
          width: isCollapsed ? 0 : width,
          overflow: "hidden",
          transition: "width 0.2s ease",
        }}
      >
        <div
          style={{
            width,
            height: "100%",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export const CollapsibleSidebar = memo(CollapsibleSidebarComponent);
CollapsibleSidebar.displayName = "CollapsibleSidebar";
