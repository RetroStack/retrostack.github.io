/**
 * View Mode Toggle Component
 *
 * Shared view mode toggle for library views.
 * Switches between grid and list view modes.
 *
 * @module core/library/components/ViewModeToggle
 */
"use client";

import { GridViewIcon, ListViewIcon } from "@/core/components/icons/ViewIcons";
import type { ViewMode } from "@/core/lib/filters/types";

export interface ViewModeToggleProps {
  /** Current view mode */
  viewMode: ViewMode;
  /** Callback when view mode changes */
  onViewModeChange: (mode: ViewMode) => void;
}

/**
 * Toggle between grid and list view modes
 *
 * @example
 * ```tsx
 * <ViewModeToggle
 *   viewMode={viewMode}
 *   onViewModeChange={handleViewModeChange}
 * />
 * ```
 */
export function ViewModeToggle({ viewMode, onViewModeChange }: ViewModeToggleProps) {
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => onViewModeChange("grid")}
        className={`p-2 rounded transition-colors ${
          viewMode === "grid"
            ? "bg-retro-cyan/20 text-retro-cyan"
            : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
        }`}
        title="Grid view"
        aria-label="Grid view"
        aria-pressed={viewMode === "grid"}
      >
        <GridViewIcon className="w-4 h-4" />
      </button>
      <button
        onClick={() => onViewModeChange("list")}
        className={`p-2 rounded transition-colors ${
          viewMode === "list"
            ? "bg-retro-cyan/20 text-retro-cyan"
            : "text-gray-400 hover:text-white hover:bg-retro-grid/20"
        }`}
        title="List view"
        aria-label="List view"
        aria-pressed={viewMode === "list"}
      >
        <ListViewIcon className="w-4 h-4" />
      </button>
    </div>
  );
}
