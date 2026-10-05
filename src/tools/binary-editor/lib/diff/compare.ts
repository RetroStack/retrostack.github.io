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
 * Codes stored in DiffResult.typeByOffset. One byte per offset keeps a 16 MB
 * comparison at 16 MB instead of one object per differing byte, and makes the
 * per-cell lookup the diff view performs O(1).
 */
const DIFF_TYPE_BY_CODE: readonly DiffType[] = ["unchanged", "modified", "added", "removed"];
const CODE_UNCHANGED = 0;
const CODE_MODIFIED = 1;
const CODE_ADDED = 2;
const CODE_REMOVED = 3;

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
  /**
   * Diff type code for every offset of the aligned view, indexed by offset.
   * Read it through getDiffTypeAtOffset; the byte values themselves come from
   * the input buffers.
   */
  typeByOffset: Uint8Array;
  /** Contiguous regions of differences, sorted and non-overlapping */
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
  /** Minimum region size to merge adjacent regions (default: 1) */
  minRegionGap?: number;
}

/**
 * Compare two binary arrays and find differences
 *
 * @param left - Left/original binary data
 * @param right - Right/new binary data
 * @param options - Comparison options
 * @returns Diff result with the per-offset type index, regions, and statistics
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
  const { minRegionGap = 1 } = options;

  const leftLength = left.length;
  const rightLength = right.length;
  const maxLength = Math.max(leftLength, rightLength);
  const commonLength = Math.min(leftLength, rightLength);

  // Single pass over the overlap; the tail beyond the shorter file is one
  // run of added or removed bytes.
  const typeByOffset = new Uint8Array(maxLength);
  let modifiedBytes = 0;
  for (let i = 0; i < commonLength; i++) {
    if (left[i] !== right[i]) {
      typeByOffset[i] = CODE_MODIFIED;
      modifiedBytes++;
    }
  }
  const unchangedBytes = commonLength - modifiedBytes;
  const addedBytes = rightLength - commonLength;
  const removedBytes = leftLength - commonLength;
  if (addedBytes > 0) typeByOffset.fill(CODE_ADDED, commonLength);
  if (removedBytes > 0) typeByOffset.fill(CODE_REMOVED, commonLength);

  const regions = buildDiffRegions(typeByOffset, minRegionGap);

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
    typeByOffset,
    regions,
    stats,
    leftLength,
    rightLength,
    maxLength,
  };
}

/**
 * Build contiguous regions from the per-offset type index
 */
function buildDiffRegions(typeByOffset: Uint8Array, minGap: number): DiffRegion[] {
  const regions: DiffRegion[] = [];
  let currentRegion: DiffRegion | null = null;

  for (let offset = 0; offset < typeByOffset.length; offset++) {
    const code = typeByOffset[offset];
    if (code === CODE_UNCHANGED) continue;
    const type = DIFF_TYPE_BY_CODE[code];

    if (currentRegion && offset <= currentRegion.endOffset + minGap && type === currentRegion.type) {
      // Extend current region
      currentRegion.endOffset = offset;
      currentRegion.length = offset - currentRegion.startOffset + 1;
    } else {
      // Save current region and start a new one
      if (currentRegion) regions.push(currentRegion);
      currentRegion = { startOffset: offset, endOffset: offset, type, length: 1 };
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
  if (offset < 0 || offset >= result.maxLength) {
    return "unchanged";
  }
  return DIFF_TYPE_BY_CODE[result.typeByOffset[offset]];
}

/**
 * Index of the last region that starts at or before the offset, or -1.
 * Regions are sorted and non-overlapping, so this is a binary search.
 */
function findLastRegionStartingAtOrBefore(regions: DiffRegion[], offset: number): number {
  let low = 0;
  let high = regions.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >>> 1;
    if (regions[mid].startOffset <= offset) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

export type RegionStep = "first" | "previous" | "next" | "last";

/**
 * The region the compare view's navigation lands on from the current one:
 * previous and next wrap around, and from no current region (-1) previous
 * goes to the last and next to the first. -1 when there are no regions.
 */
export function steppedRegionIndex(count: number, current: number, step: RegionStep): number {
  if (count === 0) return -1;
  if (step === "first") return 0;
  if (step === "last") return count - 1;
  if (step === "previous") return current <= 0 ? count - 1 : current - 1;
  return current >= count - 1 ? 0 : current + 1;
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
  const index = findLastRegionStartingAtOrBefore(result.regions, offset);
  if (index === -1) return null;
  const region = result.regions[index];
  return offset <= region.endOffset ? region : null;
}

/**
 * Get the index of the region containing a specific offset, or of the
 * closest region before it (-1 when the offset precedes every region)
 */
export function getRegionIndexAtOffset(
  result: DiffResult,
  offset: number
): number {
  return findLastRegionStartingAtOrBefore(result.regions, offset);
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
