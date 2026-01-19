/**
 * Toolbar Section Component
 *
 * A collapsible section for organizing toolbar items.
 * Used in side toolbars to group related actions.
 *
 * @module core/components/editor/ToolbarSection
 */
"use client";

import { useState, useCallback, type ReactNode } from "react";
import { ChevronDownIcon, ChevronRightIcon } from "@/core/components/icons/NavigationIcons";

export interface ToolbarSectionProps {
  /** Unique identifier for the section */
  id: string;
  /** Section title */
  title: string;
  /** Whether the section is expanded (controlled mode) */
  expanded?: boolean;
  /** Callback when expansion state changes (controlled mode) */
  onToggle?: (expanded: boolean) => void;
  /** Whether the section can be collapsed (default: true) */
  collapsible?: boolean;
  /** Default expanded state for uncontrolled mode (default: true) */
  defaultExpanded?: boolean;
  /** Section content */
  children: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Collapsible toolbar section with title header
 * Supports both controlled and uncontrolled modes
 */
export function ToolbarSection({
  id,
  title,
  expanded: controlledExpanded,
  onToggle,
  collapsible = true,
  defaultExpanded = true,
  children,
  className = "",
}: ToolbarSectionProps) {
  // Internal state for uncontrolled mode
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);

  // Use controlled value if provided, otherwise use internal state
  const isControlled = controlledExpanded !== undefined;
  const isExpanded = isControlled ? controlledExpanded : internalExpanded;

  const handleToggle = useCallback(() => {
    if (!collapsible) return;

    const newValue = !isExpanded;
    if (isControlled) {
      onToggle?.(newValue);
    } else {
      setInternalExpanded(newValue);
    }
  }, [collapsible, isExpanded, isControlled, onToggle]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!collapsible) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleToggle();
      }
    },
    [collapsible, handleToggle],
  );

  return (
    <div className={`toolbar-section ${className}`} data-section-id={id}>
      {/* Section Header */}
      <div
        className={`
          flex items-center gap-2 px-3 py-2
          text-xs font-medium text-gray-400 uppercase tracking-wider
          ${collapsible ? "cursor-pointer hover:text-gray-300 hover:bg-retro-grid/20" : ""}
          border-b border-retro-grid/30
          transition-colors
        `}
        onClick={collapsible ? handleToggle : undefined}
        onKeyDown={collapsible ? handleKeyDown : undefined}
        tabIndex={collapsible ? 0 : undefined}
        role={collapsible ? "button" : undefined}
        aria-expanded={collapsible ? isExpanded : undefined}
        aria-controls={collapsible ? `${id}-content` : undefined}
      >
        {collapsible && (
          <span className="w-3 h-3 flex-shrink-0">
            {isExpanded ? (
              <ChevronDownIcon className="w-3 h-3" />
            ) : (
              <ChevronRightIcon className="w-3 h-3" />
            )}
          </span>
        )}
        <span>{title}</span>
      </div>

      {/* Section Content */}
      {isExpanded && (
        <div id={`${id}-content`} className="p-2">
          {children}
        </div>
      )}
    </div>
  );
}
