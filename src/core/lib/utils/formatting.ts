/**
 * Shared Formatting Utilities
 *
 * Common formatting functions used across tools.
 *
 * @module lib/utils/formatting
 */

// =============================================================================
// Counts
// =============================================================================

/**
 * A number with the word for what it counts: "1 character", "2 characters".
 *
 * Only exactly one is singular. Give the plural where it is not the singular
 * with an s ("entry", "entries").
 */
export function formatCount(count: number, singular: string, plural: string = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

// =============================================================================
// File Size Formatting
// =============================================================================

/**
 * Format a file size in bytes as a human-readable string
 * @param bytes Number of bytes
 * @param decimals Number of decimal places (default: 1)
 * @returns Formatted string (e.g., "1.5 KB")
 */
export function formatFileSize(bytes: number, decimals: number = 1): string {
  // Nothing, less than one byte, or not a number at all: there is no unit to name.
  if (!Number.isFinite(bytes) || bytes < 1) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB"];
  // Held to the units there are. A storage quota of a terabyte used to index
  // past the end of them and read "1.1 undefined".
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));

  if (i === 0) {
    return `${bytes} ${bytes === 1 ? "Byte" : "Bytes"}`;
  }

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

/**
 * Format byte count with exact value
 * @param bytes Number of bytes
 * @returns Formatted string (e.g., "1,024 bytes (1 KB)")
 */
export function formatBytesDetailed(bytes: number): string {
  const formatted = formatFileSize(bytes, 2);
  const exact = bytes.toLocaleString();

  if (bytes < 1024) {
    return `${exact} bytes`;
  }

  return `${exact} bytes (${formatted})`;
}

// =============================================================================
// Time Formatting
// =============================================================================

/**
 * Format a relative time (e.g., "5 minutes ago")
 * @param timestamp Unix timestamp in milliseconds
 * @returns Relative time string
 */
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${formatCount(days, "day")} ago`;
  }
  if (hours > 0) {
    return `${formatCount(hours, "hour")} ago`;
  }
  if (minutes > 0) {
    return `${formatCount(minutes, "minute")} ago`;
  }
  return "Just now";
}

/**
 * Format a timestamp with date and time for tooltips/display
 * @param timestamp Unix timestamp in milliseconds
 * @returns Formatted date/time string (e.g., "Jan 15, 2024, 3:30 PM")
 */
export function formatDateWithTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Format a timestamp for display (date and time)
 * @param timestamp Unix timestamp in milliseconds
 * @returns Formatted date/time string using locale settings
 */
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString();
}
