/**
 * Read-Only Badge Component
 *
 * A badge indicating that a document or resource is read-only.
 * Used for built-in resources that cannot be modified directly.
 *
 * @module core/components/editor/ReadOnlyBadge
 */
"use client";

export interface ReadOnlyBadgeProps {
  /** Badge text (default: "Read-only") */
  label?: string;
  /** Tooltip text explaining the read-only status */
  tooltip?: string;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Badge indicating read-only status
 * Styled with amber color to indicate caution/warning
 */
export function ReadOnlyBadge({
  label = "Read-only",
  tooltip = "This item is read-only. Use 'Save As' to create an editable copy.",
  className = "",
}: ReadOnlyBadgeProps) {
  return (
    <span
      className={`flex-shrink-0 text-xs px-2 py-0.5 rounded bg-retro-amber/20 text-retro-amber-text border border-retro-amber/30 ${className}`}
      title={tooltip}
    >
      {label}
    </span>
  );
}
