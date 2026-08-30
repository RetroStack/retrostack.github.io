/**
 * The Windows 95 palette.
 *
 * These are literal hex values, not design tokens, and that is deliberate:
 * the same rule that keeps the emulator screens and the seven-segment
 * display on hardware colours applies here. This window is a reproduction of
 * a specific historical UI, so it has to keep its own colours through a
 * theme switch - a "dark mode" Disk Defragmenter is not a Disk
 * Defragmenter.
 *
 * The chrome values below are the standard Windows 95/98 system colours.
 * The cluster values are a reconstruction from the same 16-colour system
 * palette; published sources for the exact Show Details block colours are
 * thin, so they were chosen to match reference screenshots.
 *
 * @module core/screensaver/lib/palette
 */

import {
  CLUSTER_BAD,
  CLUSTER_FREE,
  CLUSTER_OPTIMIZED,
  CLUSTER_READING,
  CLUSTER_UNMOVABLE,
  CLUSTER_USED,
  CLUSTER_WRITING,
  type ClusterState,
} from "@/core/screensaver/lib/types";

// =============================================================================
// Window chrome
// =============================================================================

export const WIN95 = {
  /** Button face and dialog background. */
  face: "#c0c0c0",
  /** Outer bevel highlight. */
  highlight: "#ffffff",
  /** Inner bevel light. */
  light: "#dfdfdf",
  /** Inner bevel shadow. */
  shadow: "#808080",
  /** Outer bevel and window frame. */
  darkShadow: "#0a0a0a",
  /** Active title bar, left end of the gradient. */
  captionStart: "#000080",
  /** Active title bar, right end of the gradient. */
  captionEnd: "#1084d0",
  captionText: "#ffffff",
  /** Sunken client areas. */
  clientBackground: "#ffffff",
  text: "#000000",
  disabledText: "#808080",
} as const;

/**
 * The type stack.
 *
 * No web font. A real Windows machine has MS Sans Serif and gets it exactly
 * right; everyone else lands on Tahoma, its metrically close successor.
 * Shipping a fourth webfont would add bytes for every visitor and slow the
 * `document.fonts.ready` wait that every end-to-end test settles on, all for
 * a feature most visits never see.
 */
export const WIN95_FONT_STACK =
  '"MS Sans Serif", "Microsoft Sans Serif", Tahoma, Geneva, Verdana, sans-serif';

// =============================================================================
// Cluster colours
// =============================================================================

export interface ClusterStyle {
  /** Body of the block. */
  readonly fill: string;
  /**
   * A one-pixel top/left edge, or null for a flat block.
   *
   * The real thing drew its blocks with a lit edge, which is most of why the
   * map reads as chunky rather than as a bitmap.
   */
  readonly edge: string | null;
}

export const CLUSTER_STYLES: Readonly<Record<ClusterState, ClusterStyle>> = {
  [CLUSTER_FREE]: { fill: "#ffffff", edge: "#c0c0c0" },
  [CLUSTER_USED]: { fill: "#000080", edge: "#0000c8" },
  [CLUSTER_OPTIMIZED]: { fill: "#0000ff", edge: "#5a5aff" },
  [CLUSTER_UNMOVABLE]: { fill: "#808080", edge: "#c0c0c0" },
  [CLUSTER_BAD]: { fill: "#000000", edge: null },
  [CLUSTER_READING]: { fill: "#00ff00", edge: null },
  [CLUSTER_WRITING]: { fill: "#ff0000", edge: null },
};

/** Stroke for the cross drawn over a damaged cluster. */
export const BAD_CLUSTER_CROSS = "#ff0000";

// =============================================================================
// Legend
// =============================================================================

export interface LegendEntry {
  readonly state: ClusterState;
  readonly label: string;
}

/** The Legend dialog contents, in the order Win95 listed them. */
export const LEGEND_ENTRIES: readonly LegendEntry[] = [
  { state: CLUSTER_OPTIMIZED, label: "Optimized data" },
  { state: CLUSTER_USED, label: "Unoptimized data" },
  { state: CLUSTER_FREE, label: "Free space" },
  { state: CLUSTER_UNMOVABLE, label: "Data that cannot be moved" },
  { state: CLUSTER_BAD, label: "Damaged area of the disk" },
  { state: CLUSTER_READING, label: "Data that is being read" },
  { state: CLUSTER_WRITING, label: "Data that is being written" },
];
