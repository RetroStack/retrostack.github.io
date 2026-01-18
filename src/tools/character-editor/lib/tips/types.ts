/**
 * Tips & Tricks Overlay Types
 *
 * TypeScript interfaces for the tips overlay feature.
 * Defines the structure for tips, categories, and user preferences.
 *
 * @module lib/character-editor/tips/types
 */

import { TipBase, TipCategoryBase } from "@/core/lib/tips/types";

/**
 * Icon identifiers for tip categories (character editor specific)
 */
export type TipCategoryIcon =
  | "pencil"
  | "navigation"
  | "transform"
  | "layers"
  | "keyboard"
  | "overlay"
  | "save"
  | "export";

/**
 * A single tip within a category
 * Uses shared TipBase which includes optional image/imageAlt fields
 */
export type Tip = TipBase;

/**
 * A category containing multiple tips
 * Uses shared TipCategoryBase with character editor specific icons
 */
export interface TipCategory extends TipCategoryBase<TipCategoryIcon> {
  /** Tips within this category */
  tips: Tip[];
}

// Re-export shared preferences types
export type { TipsOverlayPreferences } from "@/core/lib/tips/types";
export { DEFAULT_TIPS_PREFERENCES } from "@/core/lib/tips/types";
