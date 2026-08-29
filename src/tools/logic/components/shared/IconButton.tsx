"use client";

/**
 * IconButton Component
 *
 * Reusable icon button with tooltip support.
 * Used across all toolbars (Top, Left, Right/Action).
 */

import { useState, type ReactNode } from "react";
import { useIsTouchScreen } from "@/core/hooks/useMediaQuery";

export type TooltipPosition = "top" | "bottom" | "left" | "right";

export interface IconButtonProps {
  children: ReactNode;
  tooltip: string;
  onClick?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  isActive?: boolean;
  tooltipPosition?: TooltipPosition;
  /**
   * Edge length in pixels.
   *
   * Left unset it follows the pointer: 40px with a mouse, 44px on a touch
   * screen, which is the minimum a finger can reliably hit. Pass a number only
   * where a specific size is wanted regardless.
   */
  size?: number;
  /**
   * Accessible name.
   *
   * These buttons carry only an icon, and their label lives in a hover-only
   * tooltip div that no assistive technology ever sees - 18 of the 35 buttons in
   * this tool had no accessible name at all. Defaults to `tooltip`, which is
   * already a human-readable description of the action, so every call site gets
   * a name without having to pass one; pass this only to say something different
   * from the tooltip.
   */
  ariaLabel?: string;
}

/**
 * Icon button with tooltip
 */
export function IconButton({
  children,
  tooltip,
  onClick,
  disabled,
  destructive,
  isActive,
  tooltipPosition = "left",
  size,
  ariaLabel,
}: IconButtonProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const isTouch = useIsTouchScreen();
  const edge = size ?? (isTouch ? 44 : 40);

  const getBackgroundColor = () => {
    if (disabled) return "var(--surface-secondary)";
    if (isActive) return "var(--retro-cyan)";
    if (destructive) return "var(--status-error)";
    return "var(--border-default)";
  };

  const getColor = () => {
    if (disabled) return "var(--border-strong)";
    if (isActive) return "var(--text-primary)";
    if (destructive) return "var(--status-error)";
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
        return {
          ...base,
          bottom: "100%",
          left: "50%",
          transform: "translateX(-50%)",
          marginBottom: 8,
        };
      case "bottom":
        return {
          ...base,
          top: "100%",
          left: "50%",
          transform: "translateX(-50%)",
          marginTop: 8,
        };
      case "left":
        return {
          ...base,
          right: "100%",
          top: "50%",
          transform: "translateY(-50%)",
          marginRight: 8,
        };
      case "right":
        return {
          ...base,
          left: "100%",
          top: "50%",
          transform: "translateY(-50%)",
          marginLeft: 8,
        };
    }
  };

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel ?? tooltip}
        title={ariaLabel ?? tooltip}
        onMouseEnter={() => setShowTooltip(true)}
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
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.5 : 1,
          transition: "background-color 0.15s ease",
        }}
      >
        {children}
      </button>
      {showTooltip && !disabled && (
        <div style={getTooltipStyle()}>
          {tooltip}
        </div>
      )}
    </div>
  );
}

IconButton.displayName = "IconButton";
