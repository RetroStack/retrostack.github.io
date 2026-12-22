/**
 * Shared Tips Overlay Types
 *
 * Common types for the tips overlay feature used across tools.
 *
 * @module lib/tips/types
 */

/**
 * Base interface for a single tip
 * Tool-specific types can extend this or use it directly
 */
export interface TipBase {
  /** Unique tip ID */
  id: string;
  /** Short tip title */
  title: string;
  /** Detailed tip description */
  description: string;
  /** Optional keyboard shortcut to highlight */
  shortcut?: string;
  /** Optional image path (relative to /images/tips/) */
  image?: string;
  /** Optional alt text for accessibility */
  imageAlt?: string;
}

/**
 * Base interface for a tip category
 * Generic over icon type to allow tool-specific icon sets
 */
export interface TipCategoryBase<TIcon extends string = string> {
  /** Unique category ID */
  id: string;
  /** Category display name */
  title: string;
  /** Category icon identifier */
  icon: TIcon;
  /** Short category description */
  description: string;
  /** Tips within this category */
  tips: TipBase[];
  /** Whether category is expanded by default */
  defaultExpanded?: boolean;
}

/**
 * User preferences for the tips overlay
 */
export interface TipsOverlayPreferences {
  /** Whether to show on first visit */
  showOnFirstVisit: boolean;
  /**
   * Whether the tips open at every start, seen or not: the "Show on startup"
   * switch. Off unless the user turns it on.
   */
  showOnStartup: boolean;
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
  showOnStartup: false,
  hasSeen: false,
  lastDismissedAt: null,
  expandedCategories: [],
};
