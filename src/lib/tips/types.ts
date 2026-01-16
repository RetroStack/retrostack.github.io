/**
 * Shared Tips Overlay Types
 *
 * Common types for the tips overlay feature used across tools.
 *
 * @module lib/tips/types
 */

/**
 * User preferences for the tips overlay
 */
export interface TipsOverlayPreferences {
  /** Whether to show on first visit */
  showOnFirstVisit: boolean;
  /** Whether the overlay has been seen */
  hasSeen: boolean;
  /** Timestamp of last dismissal */
  lastDismissedAt: number | null;
  /** Which categories are expanded (persisted across sessions) */
  expandedCategories: string[];
}

/**
 * Default preferences for new users
 */
export const DEFAULT_TIPS_PREFERENCES: TipsOverlayPreferences = {
  showOnFirstVisit: true,
  hasSeen: false,
  lastDismissedAt: null,
  expandedCategories: [],
};
