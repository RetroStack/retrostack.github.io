/**
 * Diff Navigator Component
 *
 * Provides navigation controls for moving between differences.
 * Shows current position and total count.
 *
 * @module components/binary-editor/diff/DiffNavigator
 */
"use client";

import { useCallback, useMemo } from "react";
import type { DiffResult, DiffRegion } from "@/lib/binary-editor/diff/compare";
import { formatOffsetHex } from "@/lib/binary-editor/utils/conversion";

/**
 * Props for DiffNavigator
 */
export interface DiffNavigatorProps {
  /** Diff result to navigate */
  diffResult: DiffResult | null;
  /** Current region index (-1 if not on a region) */
  currentRegionIndex: number;
  /** Callback when navigating to a region */
  onNavigate: (region: DiffRegion, index: number) => void;
  /** Variant: toolbar (horizontal) or panel (vertical) */
  variant?: "toolbar" | "panel";
  /** Additional CSS classes */
  className?: string;
}

/**
 * DiffNavigator Component
 *
 * Navigation controls for diff regions.
 */
export function DiffNavigator({
  diffResult,
  currentRegionIndex,
  onNavigate,
  variant = "toolbar",
  className = "",
}: DiffNavigatorProps) {
  const regions = useMemo(() => diffResult?.regions ?? [], [diffResult?.regions]);
  const totalRegions = regions.length;
  const hasRegions = totalRegions > 0;

  // Navigate to previous region
  const goToPrevious = useCallback(() => {
    if (!hasRegions) return;

    let prevIndex: number;
    if (currentRegionIndex <= 0) {
      // Wrap to last
      prevIndex = totalRegions - 1;
    } else {
      prevIndex = currentRegionIndex - 1;
    }

    onNavigate(regions[prevIndex], prevIndex);
  }, [hasRegions, currentRegionIndex, totalRegions, regions, onNavigate]);

  // Navigate to next region
  const goToNext = useCallback(() => {
    if (!hasRegions) return;

    let nextIndex: number;
    if (currentRegionIndex >= totalRegions - 1) {
      // Wrap to first
      nextIndex = 0;
    } else {
      nextIndex = currentRegionIndex + 1;
    }

    onNavigate(regions[nextIndex], nextIndex);
  }, [hasRegions, currentRegionIndex, totalRegions, regions, onNavigate]);

  // Navigate to first region
  const goToFirst = useCallback(() => {
    if (!hasRegions) return;
    onNavigate(regions[0], 0);
  }, [hasRegions, regions, onNavigate]);

  // Navigate to last region
  const goToLast = useCallback(() => {
    if (!hasRegions) return;
    onNavigate(regions[totalRegions - 1], totalRegions - 1);
  }, [hasRegions, regions, totalRegions, onNavigate]);

  // Get current region info
  const currentRegion =
    currentRegionIndex >= 0 && currentRegionIndex < totalRegions
      ? regions[currentRegionIndex]
      : null;

  // Toolbar variant (horizontal)
  if (variant === "toolbar") {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        {/* Navigation buttons */}
        <div className="flex items-center">
          <button
            onClick={goToFirst}
            disabled={!hasRegions}
            className="p-1.5 text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="First difference"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
          <button
            onClick={goToPrevious}
            disabled={!hasRegions}
            className="p-1.5 text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Previous difference (Shift+F7)"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            onClick={goToNext}
            disabled={!hasRegions}
            className="p-1.5 text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Next difference (F7)"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button
            onClick={goToLast}
            disabled={!hasRegions}
            className="p-1.5 text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Last difference"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Counter */}
        <div className="text-sm text-gray-400">
          {hasRegions ? (
            <>
              <span className="font-mono">
                {currentRegionIndex >= 0 ? currentRegionIndex + 1 : "-"}
              </span>
              <span className="text-gray-500"> / </span>
              <span className="font-mono">{totalRegions}</span>
            </>
          ) : (
            <span className="text-gray-500">No differences</span>
          )}
        </div>
      </div>
    );
  }

  // Panel variant (vertical)
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-400">Differences</span>
        <span className="text-sm font-mono text-gray-500">{totalRegions}</span>
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center justify-center gap-1">
        <button
          onClick={goToFirst}
          disabled={!hasRegions}
          className="p-2 bg-retro-dark border border-retro-grid/50 rounded text-gray-400 hover:text-white hover:border-retro-grid disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="First difference"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>
        <button
          onClick={goToPrevious}
          disabled={!hasRegions}
          className="p-2 bg-retro-dark border border-retro-grid/50 rounded text-gray-400 hover:text-white hover:border-retro-grid disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Previous difference"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <button
          onClick={goToNext}
          disabled={!hasRegions}
          className="p-2 bg-retro-dark border border-retro-grid/50 rounded text-gray-400 hover:text-white hover:border-retro-grid disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Next difference"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <button
          onClick={goToLast}
          disabled={!hasRegions}
          className="p-2 bg-retro-dark border border-retro-grid/50 rounded text-gray-400 hover:text-white hover:border-retro-grid disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Last difference"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Counter */}
      <div className="text-center text-sm">
        {hasRegions ? (
          <span className="text-gray-400">
            <span className="font-mono text-retro-cyan">
              {currentRegionIndex >= 0 ? currentRegionIndex + 1 : "-"}
            </span>
            <span className="text-gray-500"> of </span>
            <span className="font-mono">{totalRegions}</span>
          </span>
        ) : (
          <span className="text-gray-500">No differences found</span>
        )}
      </div>

      {/* Current region info */}
      {currentRegion && (
        <div className="p-2 bg-retro-dark/50 border border-retro-grid/30 rounded text-xs">
          <div className="flex justify-between text-gray-400">
            <span>Offset:</span>
            <span className="font-mono text-retro-cyan">
              {formatOffsetHex(currentRegion.startOffset)}
            </span>
          </div>
          <div className="flex justify-between text-gray-400 mt-1">
            <span>Size:</span>
            <span className="font-mono">
              {currentRegion.length} byte{currentRegion.length !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="flex justify-between text-gray-400 mt-1">
            <span>Type:</span>
            <span
              className={`font-mono ${
                currentRegion.type === "modified"
                  ? "text-amber-400"
                  : currentRegion.type === "added"
                    ? "text-green-400"
                    : "text-red-400"
              }`}
            >
              {currentRegion.type}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Props for DiffStats display
 */
export interface DiffStatsProps {
  /** Diff result to display stats for */
  diffResult: DiffResult | null;
  /** Compact mode */
  compact?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * DiffStats Component
 *
 * Displays statistics about the diff.
 */
export function DiffStats({
  diffResult,
  compact = false,
  className = "",
}: DiffStatsProps) {
  if (!diffResult) {
    return null;
  }

  const { stats, leftLength, rightLength } = diffResult;

  if (compact) {
    return (
      <div className={`flex items-center gap-4 text-xs ${className}`}>
        <span className="text-gray-400">
          <span className="text-amber-400 font-mono">{stats.modifiedBytes}</span> mod
        </span>
        <span className="text-gray-400">
          <span className="text-green-400 font-mono">{stats.addedBytes}</span> add
        </span>
        <span className="text-gray-400">
          <span className="text-red-400 font-mono">{stats.removedBytes}</span> del
        </span>
        <span className="text-gray-500">
          {stats.changedPercent.toFixed(1)}% changed
        </span>
      </div>
    );
  }

  return (
    <div className={`space-y-2 text-sm ${className}`}>
      {/* File sizes */}
      <div className="flex justify-between text-gray-400">
        <span>Left file:</span>
        <span className="font-mono">{leftLength.toLocaleString()} bytes</span>
      </div>
      <div className="flex justify-between text-gray-400">
        <span>Right file:</span>
        <span className="font-mono">{rightLength.toLocaleString()} bytes</span>
      </div>

      <div className="border-t border-retro-grid/30 my-2" />

      {/* Change stats */}
      <div className="flex justify-between text-gray-400">
        <span>Modified:</span>
        <span className="font-mono text-amber-400">
          {stats.modifiedBytes.toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between text-gray-400">
        <span>Added:</span>
        <span className="font-mono text-green-400">
          {stats.addedBytes.toLocaleString()}
        </span>
      </div>
      <div className="flex justify-between text-gray-400">
        <span>Removed:</span>
        <span className="font-mono text-red-400">
          {stats.removedBytes.toLocaleString()}
        </span>
      </div>

      <div className="border-t border-retro-grid/30 my-2" />

      {/* Summary */}
      <div className="flex justify-between text-gray-400">
        <span>Changed:</span>
        <span className="font-mono">{stats.changedPercent.toFixed(1)}%</span>
      </div>
      <div className="flex justify-between text-gray-400">
        <span>Regions:</span>
        <span className="font-mono">{stats.regionCount}</span>
      </div>
    </div>
  );
}

export default DiffNavigator;
