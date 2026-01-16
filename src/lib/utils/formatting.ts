/**
 * Shared Formatting Utilities
 *
 * Common formatting functions used across tools.
 *
 * @module lib/utils/formatting
 */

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
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
  if (hours > 0) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  if (minutes > 0) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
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
