"use client";

/**
 * ZoomControls Component
 *
 * Standalone zoom controls with:
 * - Zoom in/out buttons
 * - Percentage selector dropdown
 * - Fit to content button
 */

import { memo, useState, useCallback } from "react";
import { ZOOM_PRESETS } from "@/core/hooks/useZoomPan";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import { useOutsideClick } from "@/core/hooks/useOutsideClick";

export interface ZoomControlsProps {
  /** Current zoom percentage (0-100+) */
  zoomPercentage: number;
  /** Zoom in action */
  onZoomIn: () => void;
  /** Zoom out action */
  onZoomOut: () => void;
  /** Zoom to specific scale */
  onZoomTo: (scale: number) => void;
  /** Fit to content action */
  onFitToContent: () => void;
}

/**
 * ZoomControls component
 */
function ZoomControlsComponent({
  zoomPercentage,
  onZoomIn,
  onZoomOut,
  onZoomTo,
  onFitToContent,
}: ZoomControlsProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const closeDropdown = useCallback(() => setIsDropdownOpen(false), []);
  // Closed by a press outside it, by mouse or by touch, and by Escape.
  const dropdownRef = useOutsideClick<HTMLDivElement>(closeDropdown, isDropdownOpen);

  const handleZoomSelect = useCallback(
    (scale: number) => {
      onZoomTo(scale);
      setIsDropdownOpen(false);
    },
    [onZoomTo]
  );

  const toggleDropdown = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDropdownOpen((prev) => !prev);
  }, []);

  return (
    <div
      style={{
        display: "flex",
        gap: 4,
        backgroundColor: "var(--surface-secondary)",
        borderRadius: 4,
        padding: 4,
        border: "1px solid var(--border-default)",
      }}
    >
      {/* Zoom out button */}
      <ZoomButton onClick={onZoomOut} label="-" title="Zoom out" />

      {/* Percentage selector */}
      <div ref={dropdownRef} style={{ position: "relative" }}>
        <button
          onClick={toggleDropdown}
          aria-expanded={isDropdownOpen}
          style={{
            padding: "4px 8px",
            backgroundColor: isDropdownOpen ? "var(--border-strong)" : "var(--border-default)",
            color: "var(--text-primary)",
            border: "none",
            borderRadius: 2,
            cursor: "pointer",
            fontSize: 12,
            minWidth: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
          }}
          title="Select zoom level"
          aria-label={`Select zoom level, ${zoomPercentage}%`}
        >
          <span>{zoomPercentage}%</span>
          <span style={{ fontSize: 8 }}>▼</span>
        </button>

        {/* Dropdown menu */}
        {isDropdownOpen && (
          <div
            style={{
              position: "absolute",
              bottom: "100%",
              left: "50%",
              transform: "translateX(-50%)",
              marginBottom: 4,
              backgroundColor: "var(--surface-secondary)",
              border: "1px solid var(--border-default)",
              borderRadius: 4,
              overflow: "hidden",
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
              zIndex: 100,
            }}
          >
            {ZOOM_PRESETS.map((preset) => {
              const percentage = Math.round(preset * 100);
              const isActive = percentage === zoomPercentage;
              return (
                <button
                  key={preset}
                  aria-pressed={isActive}
                  onClick={() => handleZoomSelect(preset)}
                  style={{
                    display: "block",
                    width: "100%",
                    padding: "6px 16px",
                    backgroundColor: isActive ? "var(--retro-cyan)" : "transparent",
                    color: isActive ? ON_FILL_COLOR : "var(--text-primary)",
                    border: "none",
                    cursor: "pointer",
                    fontSize: 12,
                    textAlign: "center",
                    whiteSpace: "nowrap",
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = "var(--border-default)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }
                  }}
                >
                  {percentage}%
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Zoom in button */}
      <ZoomButton onClick={onZoomIn} label="+" title="Zoom in" />

      {/* Fit to content button */}
      <ZoomButton onClick={onFitToContent} label="Fit" title="Fit to content" wide />
    </div>
  );
}

/**
 * Individual zoom button
 */
function ZoomButton({
  onClick,
  label,
  title,
  wide,
}: {
  onClick: () => void;
  label: string;
  title: string;
  wide?: boolean;
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={title}
      // The sign on the button is not its name.
      aria-label={title}
      style={{
        padding: "4px 8px",
        backgroundColor: "var(--border-default)",
        color: "var(--text-primary)",
        border: "none",
        borderRadius: 2,
        cursor: "pointer",
        fontSize: 12,
        minWidth: wide ? "auto" : 24,
      }}
    >
      {label}
    </button>
  );
}

export const ZoomControls = memo(ZoomControlsComponent);
ZoomControls.displayName = "ZoomControls";
