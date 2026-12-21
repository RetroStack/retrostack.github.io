"use client";

/**
 * ExpandableToolButton Component
 *
 * A toolbar button that expands to show multiple action options in an overlay.
 * Used to consolidate related toolbar actions into a single compact button.
 */

import { useState, useCallback, useRef, useEffect, type ReactNode } from "react";
import { useIsTouchScreen } from "@/core/hooks/useMediaQuery";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";

export interface ExpandableOption {
  id: string;
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface ExpandableToolButtonProps {
  /** Icon to show on the main button */
  icon: ReactNode;
  /** Tooltip for the main button */
  tooltip: string;
  /** Options to show in the expanded overlay */
  options: ExpandableOption[];
  /** Whether all options are disabled */
  disabled?: boolean;
  /** Position of tooltip */
  tooltipPosition?: "top" | "bottom" | "left" | "right";
  /**
   * Edge length in pixels.
   *
   * Left unset it follows the pointer, the same way `IconButton` does: 40px with
   * a mouse, 44px on a touch screen. Pass a number only where a specific size is
   * wanted regardless.
   */
  size?: number;
}

/**
 * Option button with hover state
 */
function OptionButton({
  option,
  onClick,
}: {
  option: ExpandableOption;
  onClick: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={onClick}
      disabled={option.disabled}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 10px",
        backgroundColor: isHovered && !option.disabled ? "var(--border-default)" : "transparent",
        border: "none",
        borderRadius: 4,
        color: option.disabled ? "var(--border-strong)" : "var(--text-primary)",
        fontSize: 12,
        textAlign: "left" as const,
        transition: "background-color 0.15s ease",
        cursor: option.disabled ? "not-allowed" : "pointer",
        opacity: option.disabled ? 0.5 : 1,
        width: "100%",
      }}
      title={option.label}
    >
      <span
        style={{
          width: 18,
          height: 18,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {option.icon}
      </span>
      <span style={{ flex: 1, whiteSpace: "nowrap" as const }}>{option.label}</span>
    </button>
  );
}

/**
 * Expandable tool button with overlay options
 */
export function ExpandableToolButton({
  icon,
  tooltip,
  options,
  disabled,
  tooltipPosition = "left",
  size,
}: ExpandableToolButtonProps) {
  const isTouch = useIsTouchScreen();
  const edge = size ?? (isTouch ? 44 : 40);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close overlay when clicking outside
  useEffect(() => {
    if (!isExpanded) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsExpanded(false);
      }
    };

    // Use capture phase to catch clicks before they're handled by other elements
    document.addEventListener("mousedown", handleClickOutside, true);
    return () => document.removeEventListener("mousedown", handleClickOutside, true);
  }, [isExpanded]);

  // Close on escape key
  useEffect(() => {
    if (!isExpanded) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsExpanded(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded]);

  const handleMainClick = useCallback(() => {
    if (disabled) return;
    setIsExpanded((prev) => !prev);
    setShowTooltip(false);
  }, [disabled]);

  const handleOptionClick = useCallback((option: ExpandableOption) => {
    if (option.disabled) return;
    option.onClick();
    setIsExpanded(false);
  }, []);

  const getBackgroundColor = () => {
    if (disabled) return "var(--surface-secondary)";
    if (isExpanded) return "var(--retro-cyan)";
    return "var(--border-default)";
  };

  const getColor = () => {
    if (disabled) return "var(--border-strong)";
    if (isExpanded) return ON_FILL_COLOR;
    return "var(--text-primary)";
  };

  const getTooltipStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      position: "absolute",
      padding: "6px 10px",
      backgroundColor: "var(--retro-dark)",
      color: "var(--text-primary)",
      fontSize: 12,
      borderRadius: 4,
      whiteSpace: "nowrap",
      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.3)",
      border: "1px solid var(--border-default)",
      zIndex: 100,
    };

    switch (tooltipPosition) {
      case "top":
        return { ...base, bottom: "100%", left: "50%", transform: "translateX(-50%)", marginBottom: 8 };
      case "bottom":
        return { ...base, top: "100%", left: "50%", transform: "translateX(-50%)", marginTop: 8 };
      case "left":
        return { ...base, right: "100%", top: "50%", transform: "translateY(-50%)", marginRight: 8 };
      case "right":
        return { ...base, left: "100%", top: "50%", transform: "translateY(-50%)", marginLeft: 8 };
    }
  };

  // Check if any option is enabled
  const hasEnabledOption = options.some((opt) => !opt.disabled);
  const isButtonDisabled = disabled || !hasEnabledOption;

  // Get overlay position style based on tooltip position
  const getOverlayStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      position: "absolute",
      backgroundColor: "var(--surface-secondary)",
      border: "1px solid var(--border-default)",
      borderRadius: 8,
      padding: 6,
      display: "flex",
      flexDirection: "column",
      gap: 2,
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.4)",
      zIndex: 200,
      minWidth: 160,
    };

    switch (tooltipPosition) {
      case "bottom":
        return { ...base, top: "100%", left: "50%", transform: "translateX(-50%)", marginTop: 8 };
      case "top":
        return { ...base, bottom: "100%", left: "50%", transform: "translateX(-50%)", marginBottom: 8 };
      case "right":
        return { ...base, left: "100%", top: 0, marginLeft: 8 };
      case "left":
      default:
        return { ...base, right: "100%", top: 0, marginRight: 8 };
    }
  };

  // Get expansion indicator arrow based on position
  const getExpansionIndicator = () => {
    switch (tooltipPosition) {
      case "bottom":
        return "▼";
      case "top":
        return "▲";
      case "right":
        return "▶";
      case "left":
      default:
        return "◀";
    }
  };

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      {/* Main button */}
      <button
        onClick={handleMainClick}
        disabled={isButtonDisabled}
        // The tooltip is a hover-only div, so without these the button has no
        // name at all — nothing for a screen reader to announce and nothing to
        // address it by. The five menus it renders (Alignment, Distribution,
        // Layer Order and the rest) were unreachable except by pixel position.
        title={tooltip}
        aria-label={tooltip}
        aria-expanded={isExpanded}
        aria-haspopup="menu"
        onMouseEnter={() => !isExpanded && setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        style={{
          width: edge,
          height: edge,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: getBackgroundColor(),
          color: getColor(),
          border: "none",
          borderRadius: 6,
          cursor: isButtonDisabled ? "not-allowed" : "pointer",
          opacity: isButtonDisabled ? 0.5 : 1,
          transition: "background-color 0.15s ease",
          position: "relative",
        }}
      >
        {icon}
        {/* Expansion indicator */}
        <span
          style={{
            position: "absolute",
            bottom: 3,
            right: 3,
            fontSize: 6,
            color: getColor(),
            opacity: 0.7,
          }}
        >
          {getExpansionIndicator()}
        </span>
      </button>

      {/* Tooltip */}
      {showTooltip && !isButtonDisabled && !isExpanded && (
        <div style={getTooltipStyle()}>{tooltip}</div>
      )}

      {/* Expanded overlay - positioned based on tooltipPosition */}
      {isExpanded && (
        <div style={getOverlayStyle()}>
          {options.map((option) => (
            <OptionButton
              key={option.id}
              option={option}
              onClick={() => handleOptionClick(option)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

ExpandableToolButton.displayName = "ExpandableToolButton";
