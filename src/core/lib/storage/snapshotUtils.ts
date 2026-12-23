/**
 * Shared Snapshot Utilities
 *
 * Common utilities for snapshot management across tools: ID generation,
 * sorting and the capacity message.
 *
 * @module lib/storage/snapshotUtils
 */

import type { SnapshotBase } from "./snapshotInterfaces";
import { newId } from "@/core/lib/id";

/**
 * Default maximum number of snapshots per entity.
 * Tools can override this with their own limits.
 */
export const DEFAULT_MAX_SNAPSHOTS = 10;

/**
 * Generate a unique snapshot ID
 */
export function generateSnapshotId(): string {
  return newId();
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
 * Get capacity message for user feedback
 *
 * @param max - Maximum allowed snapshots
 * @param entityNoun - What the limit is per, where the message should say: "character set"
 * @returns Message string for capacity error
 */
export function getCapacityErrorMessage(max: number, entityNoun?: string): string {
  return `Maximum of ${max} snapshots${entityNoun ? ` per ${entityNoun}` : ""}. Delete an existing snapshot first.`;
}
