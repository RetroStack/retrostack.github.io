/**
 * Diff Legend Component
 *
 * The key to the diff view's colours (modified, added, removed), with the
 * number of bytes of each kind.
 *
 * @module tools/binary-editor/views/compare/components/DiffHighlight
 */
"use client";

import type { DiffType } from "@/tools/binary-editor/lib/diff/compare";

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
  /** Additional CSS classes */
  className?: string;
}

/**
 * DiffLegend Component
 *
 * Shows a legend explaining the diff highlighting colors.
 */
export function DiffLegend({ counts, className = "" }: DiffLegendProps) {
  const items = [
    {
      type: "modified" as DiffType,
      label: "Modified",
      count: counts?.modified,
      bgClass: "bg-amber-500/30",
    },
    {
      type: "added" as DiffType,
      label: "Added",
      count: counts?.added,
      bgClass: "bg-green-500/30",
    },
    {
      type: "removed" as DiffType,
      label: "Removed",
      count: counts?.removed,
      bgClass: "bg-red-500/30",
    },
  ];

  return (
    <div className={`flex flex-col gap-1 text-xs ${className}`}>
      {items.map((item) => (
        <div key={item.type} className={`flex items-center justify-between px-2 py-1 rounded ${item.bgClass}`}>
          <span className="text-gray-200">{item.label}</span>
          {item.count !== undefined && <span className="font-mono text-gray-400">{item.count.toLocaleString()}</span>}
        </div>
      ))}
    </div>
  );
}
