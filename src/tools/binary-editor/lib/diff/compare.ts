/**
 * Binary Diff Comparison
 *
 * Algorithms for comparing binary data and finding differences.
 * Supports byte-level comparison with change detection and statistics.
 *
 * @module lib/binary-editor/diff/compare
 */

/**
 * Type of difference at a specific offset
 */
export type DiffType = "unchanged" | "modified" | "added" | "removed";

/**
 * A single byte difference
 */
export interface ByteDiff {
  /** Offset in the aligned view */
  offset: number;
  /** Type of difference */
  type: DiffType;
  /** Value in the left/original file (undefined if added) */
  leftValue?: number;
  /** Value in the right/new file (undefined if removed) */
  rightValue?: number;
}

/**
 * A contiguous region of differences
 */
export interface DiffRegion {
  /** Start offset of the region */
  startOffset: number;
  /** End offset of the region (inclusive) */
  endOffset: number;
  /** Type of change in this region */
  type: DiffType;
  /** Number of bytes in the region */
  length: number;
}

/**
 * Statistics about the comparison
 */
export interface DiffStats {
  /** Total bytes compared */
  totalBytes: number;
  /** Number of unchanged bytes */
  unchangedBytes: number;
  /** Number of modified bytes */
  modifiedBytes: number;
  /** Number of added bytes (in right/new file) */
  addedBytes: number;
  /** Number of removed bytes (from left/original file) */
  removedBytes: number;
  /** Percentage of bytes that are unchanged */
  unchangedPercent: number;
  /** Percentage of bytes that changed (modified + added + removed) */
  changedPercent: number;
  /** Number of contiguous diff regions */
  regionCount: number;
}

/**
 * Complete diff result
 */
export interface DiffResult {
  /** Byte-level differences (sparse - only changed bytes) */
  differences: ByteDiff[];
  /** Contiguous regions of differences */
  regions: DiffRegion[];
  /** Comparison statistics */
  stats: DiffStats;
  /** Length of left/original file */
  leftLength: number;
  /** Length of right/new file */
  rightLength: number;
  /** Maximum length (for aligned view) */
  maxLength: number;
}

/**
 * Options for diff comparison
 */
export interface DiffOptions {
  /** Maximum number of differences to track (default: unlimited) */
  maxDifferences?: number;
  /** Whether to include unchanged bytes in the result (default: false) */
  includeUnchanged?: boolean;
  /** Minimum region size to merge adjacent regions (default: 1) */
  minRegionGap?: number;
}

/**
 * Compare two binary arrays and find differences
 *
 * @param left - Left/original binary data
 * @param right - Right/new binary data
 * @param options - Comparison options
 * @returns Diff result with differences, regions, and statistics
 *
 * @example
 * ```typescript
 * const result = compareBinary(originalData, modifiedData);
 * console.log(`${result.stats.changedPercent}% changed`);
 *
 * // Navigate to first difference
 * if (result.regions.length > 0) {
 *   goToOffset(result.regions[0].startOffset);
 * }
 * ```
 */
export function compareBinary(
  left: Uint8Array,
  right: Uint8Array,
  options: DiffOptions = {}
): DiffResult {
  const { maxDifferences, includeUnchanged = false, minRegionGap = 1 } = options;

  const leftLength = left.length;
  const rightLength = right.length;
  const maxLength = Math.max(leftLength, rightLength);

  const differences: ByteDiff[] = [];
  let unchangedBytes = 0;
  let modifiedBytes = 0;
  let addedBytes = 0;
  let removedBytes = 0;

  // Compare byte by byte
  for (let i = 0; i < maxLength; i++) {
    if (maxDifferences && differences.length >= maxDifferences) {
      break;
    }

    const inLeft = i < leftLength;
    const inRight = i < rightLength;
    const leftValue = inLeft ? left[i] : undefined;
    const rightValue = inRight ? right[i] : undefined;

    let type: DiffType;

    if (inLeft && inRight) {
      if (leftValue === rightValue) {
        type = "unchanged";
        unchangedBytes++;
      } else {
        type = "modified";
        modifiedBytes++;
      }
    } else if (inLeft && !inRight) {
      type = "removed";
      removedBytes++;
    } else {
      type = "added";
      addedBytes++;
    }

    if (type !== "unchanged" || includeUnchanged) {
      differences.push({
        offset: i,
        type,
        leftValue,
        rightValue,
      });
    }
  }

  // Build contiguous regions from differences
  const regions = buildDiffRegions(differences, minRegionGap);

  // Calculate statistics
  const totalBytes = maxLength;
  const changedBytes = modifiedBytes + addedBytes + removedBytes;

  const stats: DiffStats = {
    totalBytes,
    unchangedBytes,
    modifiedBytes,
    addedBytes,
    removedBytes,
    unchangedPercent: totalBytes > 0 ? (unchangedBytes / totalBytes) * 100 : 100,
    changedPercent: totalBytes > 0 ? (changedBytes / totalBytes) * 100 : 0,
    regionCount: regions.length,
  };

  return {
    differences,
    regions,
    stats,
    leftLength,
    rightLength,
    maxLength,
  };
}

/**
 * Build contiguous regions from sparse differences
 */
function buildDiffRegions(
  differences: ByteDiff[],
  minGap: number
): DiffRegion[] {
  if (differences.length === 0) {
    return [];
  }

  // Filter out unchanged bytes
  const changedDiffs = differences.filter((d) => d.type !== "unchanged");
  if (changedDiffs.length === 0) {
    return [];
  }

  const regions: DiffRegion[] = [];
  let currentRegion: DiffRegion | null = null;

  for (const diff of changedDiffs) {
    if (!currentRegion) {
      // Start a new region
      currentRegion = {
        startOffset: diff.offset,
        endOffset: diff.offset,
        type: diff.type,
        length: 1,
      };
    } else if (
      diff.offset <= currentRegion.endOffset + minGap &&
      diff.type === currentRegion.type
    ) {
      // Extend current region
      currentRegion.endOffset = diff.offset;
      currentRegion.length = currentRegion.endOffset - currentRegion.startOffset + 1;
    } else {
      // Save current region and start a new one
      regions.push(currentRegion);
      currentRegion = {
        startOffset: diff.offset,
        endOffset: diff.offset,
        type: diff.type,
        length: 1,
      };
    }
  }

  // Don't forget the last region
  if (currentRegion) {
    regions.push(currentRegion);
  }

  return regions;
}

/**
 * Get the diff type at a specific offset
 */
export function getDiffTypeAtOffset(
  result: DiffResult,
  offset: number
): DiffType {
  // Binary search for the offset in differences
  const diff = result.differences.find((d) => d.offset === offset);
  if (diff) {
    return diff.type;
  }

  // If not in differences array and within both files, it's unchanged
  if (offset < result.leftLength && offset < result.rightLength) {
    return "unchanged";
  }

  // Beyond left file but within right
  if (offset >= result.leftLength && offset < result.rightLength) {
    return "added";
  }

  // Beyond right file but within left
  if (offset < result.leftLength && offset >= result.rightLength) {
    return "removed";
  }

  return "unchanged";
}

/**
 * Find the next difference region from a given offset
 */
export function findNextDiffRegion(
  result: DiffResult,
  fromOffset: number,
  wrap: boolean = true
): DiffRegion | null {
  if (result.regions.length === 0) {
    return null;
  }

  // Find first region starting after fromOffset
  for (const region of result.regions) {
    if (region.startOffset > fromOffset) {
      return region;
    }
  }

  // If wrapping, return the first region
  if (wrap && result.regions.length > 0) {
    return result.regions[0];
  }

  return null;
}

/**
 * Find the previous difference region from a given offset
 */
export function findPreviousDiffRegion(
  result: DiffResult,
  fromOffset: number,
  wrap: boolean = true
): DiffRegion | null {
  if (result.regions.length === 0) {
    return null;
  }

  // Find last region ending before fromOffset
  for (let i = result.regions.length - 1; i >= 0; i--) {
    const region = result.regions[i];
    if (region.endOffset < fromOffset) {
      return region;
    }
  }

  // If wrapping, return the last region
  if (wrap && result.regions.length > 0) {
    return result.regions[result.regions.length - 1];
  }

  return null;
}

/**
 * Get the region containing a specific offset
 */
export function getRegionAtOffset(
  result: DiffResult,
  offset: number
): DiffRegion | null {
  for (const region of result.regions) {
    if (offset >= region.startOffset && offset <= region.endOffset) {
      return region;
    }
  }
  return null;
}

/**
 * Get the index of the region containing a specific offset
 */
export function getRegionIndexAtOffset(
  result: DiffResult,
  offset: number
): number {
  for (let i = 0; i < result.regions.length; i++) {
    const region = result.regions[i];
    if (offset >= region.startOffset && offset <= region.endOffset) {
      return i;
    }
    if (offset < region.startOffset) {
      return i > 0 ? i - 1 : -1;
    }
  }
  return result.regions.length > 0 ? result.regions.length - 1 : -1;
}

/**
 * Check if two binary arrays are identical
 */
export function areIdentical(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) {
    return false;
  }

  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) {
      return false;
    }
  }

  return true;
}

/**
 * Get a summary of differences in a human-readable format
 */
export function getDiffSummary(result: DiffResult): string {
  const { stats } = result;

  if (stats.changedPercent === 0) {
    return "Files are identical";
  }

  const parts: string[] = [];

  if (stats.modifiedBytes > 0) {
    parts.push(`${stats.modifiedBytes} modified`);
  }
  if (stats.addedBytes > 0) {
    parts.push(`${stats.addedBytes} added`);
  }
  if (stats.removedBytes > 0) {
    parts.push(`${stats.removedBytes} removed`);
  }

  const regionText =
    stats.regionCount === 1
      ? "1 region"
      : `${stats.regionCount} regions`;

  return `${parts.join(", ")} (${regionText})`;
}

/**
 * Get CSS class for diff type highlighting
 */
export function getDiffTypeClass(type: DiffType): string {
  switch (type) {
    case "modified":
      return "bg-yellow-500/30 text-yellow-200";
    case "added":
      return "bg-green-500/30 text-green-200";
    case "removed":
      return "bg-red-500/30 text-red-200";
    default:
      return "";
  }
}

/**
 * Get display color for diff type
 */
export function getDiffTypeColor(type: DiffType): string {
  switch (type) {
    case "modified":
      return "#f59e0b"; // amber
    case "added":
      return "#22c55e"; // green
    case "removed":
      return "#ef4444"; // red
    default:
      return "inherit";
  }
}
