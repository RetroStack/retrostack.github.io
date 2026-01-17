/**
 * Shared Snapshot Utilities
 *
 * Common utilities for snapshot management across tools.
 * Provides ID generation, validation, and sorting functions.
 *
 * @module lib/storage/snapshotUtils
 */

import type { SnapshotBase } from "./snapshotInterfaces";

/**
 * Default maximum number of snapshots per entity.
 * Tools can override this with their own limits.
 */
export const DEFAULT_MAX_SNAPSHOTS = 10;

/**
 * Generate a unique snapshot ID using crypto.randomUUID
 */
export function generateSnapshotId(): string {
  return crypto.randomUUID();
}

/**
 * Validate a snapshot name.
 * Names must be non-empty and not too long.
 *
 * @param name - The name to validate
 * @param maxLength - Maximum allowed length (default: 100)
 * @returns Validation result with trimmed name or error
 */
export function validateSnapshotName(
  name: string,
  maxLength: number = 100
): { valid: true; name: string } | { valid: false; error: string } {
  const trimmed = name.trim();

  if (!trimmed) {
    return { valid: false, error: "Snapshot name cannot be empty" };
  }

  if (trimmed.length > maxLength) {
    return {
      valid: false,
      error: `Snapshot name cannot exceed ${maxLength} characters`,
    };
  }

  return { valid: true, name: trimmed };
}

/**
 * Sort snapshots by creation date (newest first)
 *
 * @param snapshots - Array of snapshots to sort
 * @returns New sorted array (does not mutate original)
 */
export function sortSnapshotsByDate<T extends SnapshotBase>(snapshots: T[]): T[] {
  return [...snapshots].sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Format a snapshot creation date for display
 *
 * @param createdAt - Timestamp in milliseconds
 * @returns Formatted date string
 */
export function formatSnapshotDate(createdAt: number): string {
  return new Date(createdAt).toLocaleString();
}

/**
 * Check if snapshots are at capacity
 *
 * @param count - Current number of snapshots
 * @param max - Maximum allowed snapshots
 * @returns True if at or over capacity
 */
export function isAtCapacity(count: number, max: number): boolean {
  return count >= max;
}

/**
 * Get capacity message for user feedback
 *
 * @param max - Maximum allowed snapshots
 * @returns Message string for capacity error
 */
export function getCapacityErrorMessage(max: number): string {
  return `Maximum of ${max} snapshots. Delete an existing snapshot first.`;
}
