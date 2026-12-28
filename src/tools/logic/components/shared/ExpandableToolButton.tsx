"use client";

/**
 * ExpandableToolButton Component
 *
 * A toolbar button that expands to show multiple action options in an overlay.
 * Used to consolidate related toolbar actions into a single compact button.
 *
 * The overlay is a menu: the focus goes to its first entry when it opens, the
 * arrows, Home and End move over the entries that can be done, Escape closes
 * it, and the focus goes back to the button.
 */

import { useState, useCallback, useRef, useEffect, useLayoutEffect, type ReactNode } from "react";
import { moveMenuFocus } from "@/core/components/menuKeys";
import { useIsTouchScreen } from "@/core/hooks/useMediaQuery";
import { besideRect, liftIntoWindow } from "@/tools/logic/components/shared/beside";
import { ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import { useOutsideClick } from "@/core/hooks/useOutsideClick";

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
      role="menuitem"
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
  // Where the button is in the window while its menu is open; null while it is closed.
  const [openAt, setOpenAt] = useState<DOMRect | null>(null);
  const isExpanded = openAt !== null;
  const [hoveredAt, setHoveredAt] = useState<DOMRect | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const [lift, setLift] = useState(0);
  const close = useCallback(() => {
    setOpenAt(null);
    setLift(0);
  }, []);
  // Closed by Escape and by a press outside it, by mouse or by touch. Heard on the way down:
  // the canvas beside the rail stops the presses it is given.
  const containerRef = useOutsideClick<HTMLDivElement>(close, isExpanded, { capture: true });

  // Once the menu is drawn, lift it by however much of it would be below the
  // window where it stands unlifted.
  useLayoutEffect(() => {
    if (!openAt || !overlayRef.current) return;
    const box = overlayRef.current.getBoundingClientRect();
    const needed = liftIntoWindow({ top: box.top + lift, bottom: box.bottom + lift });
    if (needed !== lift) setLift(needed);
  }, [openAt, lift]);

  // The menu is placed from where the button is: when the rail is scrolled or
  // the window resized the button is somewhere else, and the menu goes with
  // it. It does not close: a browser reports a scroll a frame late, so the
  // scroll that brought the button into view arrives after the click on it.
  useEffect(() => {
    if (!isExpanded) return;
    const follow = () => setOpenAt(containerRef.current?.getBoundingClientRect() ?? null);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [isExpanded, containerRef]);

  const handleMainClick = useCallback(() => {
    if (disabled) return;
    if (isExpanded) close();
    else setOpenAt(containerRef.current?.getBoundingClientRect() ?? null);
    setHoveredAt(null);
  }, [disabled, isExpanded, close, containerRef]);

  const handleOptionClick = useCallback((option: ExpandableOption) => {
    if (option.disabled) return;
    // The focus goes back before the entry acts: it was on an entry that is about to be gone.
    mainRef.current?.focus();
    option.onClick();
    close();
  }, [close]);

  // The focus comes into the menu when it opens.
  useEffect(() => {
    if (isExpanded) overlayRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
  }, [isExpanded]);

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      // The menu's own: it closes, and the page's Escape is not asked as well.
      event.preventDefault();
      event.stopPropagation();
      mainRef.current?.focus();
      close();
    } else {
      moveMenuFocus(event, [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')]);
    }
  };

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

  const tooltipStyle = (rect: DOMRect): React.CSSProperties => ({
    padding: "6px 10px",
    backgroundColor: "var(--retro-dark)",
    color: "var(--text-primary)",
    fontSize: 12,
    borderRadius: 4,
    whiteSpace: "nowrap",
    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.3)",
    border: "1px solid var(--border-default)",
    zIndex: 100,
    pointerEvents: "none",
    ...besideRect(rect, tooltipPosition, "centre"),
  });

  // Check if any option is enabled
  const hasEnabledOption = options.some((opt) => !opt.disabled);
  const isButtonDisabled = disabled || !hasEnabledOption;

  // The menu, placed against the window from where the button is (see
  // beside.ts): beside a rail it starts level with the button, and it is
  // lifted where it would run past the bottom of the window.
  const overlayStyle = (rect: DOMRect): React.CSSProperties => ({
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
    marginTop: -lift,
    ...besideRect(rect, tooltipPosition, tooltipPosition === "left" || tooltipPosition === "right" ? "start" : "centre"),
  });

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
        ref={mainRef}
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
        onMouseEnter={(event) => !isExpanded && setHoveredAt(event.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setHoveredAt(null)}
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
      {hoveredAt && !isButtonDisabled && !isExpanded && (
        <div style={tooltipStyle(hoveredAt)}>{tooltip}</div>
      )}

      {/* Expanded overlay - positioned based on tooltipPosition */}
      {openAt && (
        <div ref={overlayRef} role="menu" aria-label={tooltip} onKeyDown={handleMenuKeyDown} style={overlayStyle(openAt)}>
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
