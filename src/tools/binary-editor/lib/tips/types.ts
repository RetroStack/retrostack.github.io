/**
 * Binary Editor Tips & Tricks Types
 *
 * TypeScript interfaces for the tips overlay feature.
 * Defines the structure for tips, categories, and user preferences.
 *
 * @module lib/binary-editor/tips/types
 */

import { TipBase, TipCategoryBase } from "@/core/lib/tips/types";

/**
 * Icon identifiers for tip categories (binary editor specific)
 */
export type TipCategoryIcon =
  | "hex"
  | "navigation"
  | "selection"
  | "search"
  | "keyboard"
  | "checksum"
  | "import"
  | "export"
  | "history";

/**
 * A single tip within a category
 * Uses shared TipBase which includes optional image/imageAlt fields
 */
export type Tip = TipBase;

/**
 * A category containing multiple tips
 * Uses shared TipCategoryBase with binary editor specific icons
 */
export interface TipCategory extends TipCategoryBase<TipCategoryIcon> {
  /** Tips within this category */
  tips: Tip[];
}

// Re-export shared preferences types
export type { TipsOverlayPreferences } from "@/core/lib/tips/types";
export { DEFAULT_TIPS_PREFERENCES } from "@/core/lib/tips/types";
