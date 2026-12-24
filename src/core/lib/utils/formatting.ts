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
  return `${count} ${pluralOf(count, singular, plural)}`;
}

/**
 * The word for what a number counts, without the number: "match" for exactly
 * one, "matches" for any other. For where the number is drawn apart from it.
 */
export function pluralOf(count: number, singular: string, plural: string = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

// =============================================================================
// File Size Formatting
// =============================================================================

export interface FileSizeOptions {
  /** Decimal places (default 1). Trailing zeros are dropped: "1 KB", not "1.0 KB". */
  decimals?: number;
  /**
   * What a KB is: 1024 bytes (the default, as the editors and the Files meter
   * count) or 1000, as a download size and a disk's label are quoted.
   */
  base?: 1024 | 1000;
}

/**
 * Format a file size in bytes as a human-readable string
 * @param bytes Number of bytes
 * @param options Decimal places, as a number, or the options above
 * @returns Formatted string (e.g., "1.5 KB", "512 bytes")
 */
export function formatFileSize(bytes: number, options: number | FileSizeOptions = {}): string {
  const { decimals = 1, base = 1024 } = typeof options === "number" ? { decimals: options } : options;
  // Nothing, less than one byte, or not a number at all: there is no unit to name.
  if (!Number.isFinite(bytes) || bytes < 1) return "0 bytes";

  const sizes = ["bytes", "KB", "MB", "GB", "TB", "PB"];
  // Stepped rather than taken from a quotient of logarithms, which is not
  // exact at every power (log(1000) / log(10) is 2.9999999999999996): a size
  // on a boundary must not fall into the unit below. Held to the units there
  // are: a storage quota of a terabyte used to index past the end of them and
  // read "1.1 undefined".
  let i = 0;
  let value = bytes;
  while (value >= base && i < sizes.length - 1) {
    value /= base;
    i++;
  }

  if (i === 0) {
    return formatCount(bytes, "byte");
  }

  return `${parseFloat(value.toFixed(decimals))} ${sizes[i]}`;
}

/** What to say of a file over a size limit, which is given in bytes. */
export function fileTooLargeMessage(maxBytes: number): string {
  return `File too large. Maximum size is ${formatFileSize(maxBytes)}.`;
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
