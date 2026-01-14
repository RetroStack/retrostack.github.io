/**
 * Diff Highlight Component
 *
 * Provides visual highlighting for diff types (modified, added, removed).
 * Used to style bytes in the diff view.
 *
 * @module components/binary-editor/diff/DiffHighlight
 */
"use client";

import type { DiffType } from "@/lib/binary-editor/diff/compare";

/**
 * Props for DiffHighlight
 */
export interface DiffHighlightProps {
  /** Type of difference */
  type: DiffType;
  /** Child content to highlight */
  children: React.ReactNode;
  /** Whether this is the currently selected/focused diff */
  isActive?: boolean;
  /** Whether to show a subtle highlight even for unchanged */
  showUnchanged?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Get background color class for diff type
 */
function getBackgroundClass(type: DiffType, isActive: boolean): string {
  const activeModifier = isActive ? "/50" : "/30";

  switch (type) {
    case "modified":
      return `bg-amber-500${activeModifier}`;
    case "added":
      return `bg-green-500${activeModifier}`;
    case "removed":
      return `bg-red-500${activeModifier}`;
    default:
      return "";
  }
}

/**
 * Get text color class for diff type
 */
function getTextClass(type: DiffType): string {
  switch (type) {
    case "modified":
      return "text-amber-200";
    case "added":
      return "text-green-200";
    case "removed":
      return "text-red-200";
    default:
      return "";
  }
}

/**
 * Get border class for active state
 */
function getBorderClass(type: DiffType, isActive: boolean): string {
  if (!isActive) return "";

  switch (type) {
    case "modified":
      return "ring-1 ring-amber-400";
    case "added":
      return "ring-1 ring-green-400";
    case "removed":
      return "ring-1 ring-red-400";
    default:
      return "";
  }
}

/**
 * DiffHighlight Component
 *
 * Wraps content with visual highlighting based on diff type.
 */
export function DiffHighlight({
  type,
  children,
  isActive = false,
  showUnchanged = false,
  className = "",
}: DiffHighlightProps) {
  // Don't apply any styling for unchanged unless showUnchanged is true
  if (type === "unchanged" && !showUnchanged) {
    return <span className={className}>{children}</span>;
  }

  const bgClass = getBackgroundClass(type, isActive);
  const textClass = getTextClass(type);
  const borderClass = getBorderClass(type, isActive);

  return (
    <span
      className={`
        ${bgClass}
        ${textClass}
        ${borderClass}
        ${isActive ? "rounded" : ""}
        ${className}
      `.trim()}
    >
      {children}
    </span>
  );
}

/**
 * Props for DiffLegend
 */
export interface DiffLegendProps {
  /** Whether to show count for each type */
  counts?: {
    modified?: number;
    added?: number;
    removed?: number;
  };
  /** Compact mode */
  compact?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * DiffLegend Component
 *
 * Shows a legend explaining the diff highlighting colors.
 */
export function DiffLegend({
  counts,
  compact = false,
  className = "",
}: DiffLegendProps) {
  const items = [
    {
      type: "modified" as DiffType,
      label: "Modified",
      count: counts?.modified,
      bgClass: "bg-amber-500/30",
      dotClass: "bg-amber-400",
    },
    {
      type: "added" as DiffType,
      label: "Added",
      count: counts?.added,
      bgClass: "bg-green-500/30",
      dotClass: "bg-green-400",
    },
    {
      type: "removed" as DiffType,
      label: "Removed",
      count: counts?.removed,
      bgClass: "bg-red-500/30",
      dotClass: "bg-red-400",
    },
  ];

  if (compact) {
    return (
      <div className={`flex items-center gap-3 text-xs ${className}`}>
        {items.map((item) => (
          <div key={item.type} className="flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${item.dotClass}`} />
            <span className="text-gray-400">
              {item.label}
              {item.count !== undefined && (
                <span className="text-gray-500 ml-1">({item.count})</span>
              )}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1 text-xs ${className}`}>
      {items.map((item) => (
        <div
          key={item.type}
          className={`flex items-center justify-between px-2 py-1 rounded ${item.bgClass}`}
        >
          <span className="text-gray-200">{item.label}</span>
          {item.count !== undefined && (
            <span className="font-mono text-gray-400">
              {item.count.toLocaleString()}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Props for DiffBadge
 */
export interface DiffBadgeProps {
  /** Type of difference */
  type: DiffType;
  /** Additional CSS classes */
  className?: string;
}

/**
 * DiffBadge Component
 *
 * A small badge showing the diff type.
 */
export function DiffBadge({ type, className = "" }: DiffBadgeProps) {
  if (type === "unchanged") {
    return null;
  }

  const labels: Record<DiffType, string> = {
    modified: "M",
    added: "+",
    removed: "-",
    unchanged: "",
  };

  const bgClasses: Record<DiffType, string> = {
    modified: "bg-amber-500",
    added: "bg-green-500",
    removed: "bg-red-500",
    unchanged: "",
  };

  return (
    <span
      className={`
        inline-flex items-center justify-center
        w-4 h-4 rounded text-[10px] font-bold text-white
        ${bgClasses[type]}
        ${className}
      `}
    >
      {labels[type]}
    </span>
  );
}

export default DiffHighlight;
