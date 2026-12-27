/**
 * Chip Internals Types
 * ====================
 *
 * TypeScript interfaces for the zoomable GAL chip internal visualization.
 */

import type { ControlSuffix } from '@/tools/gal/lib/compiler/constants';
import type { OLMCConfig } from '@/tools/gal/lib/compiler/types';

/**
 * Fuse state in the AND array.
 *
 * JEDEC polarity: 0 is an intact link, 1 is blown. Reading it the other way is
 * what made the Internals tab report the complement of every term.
 * - intact: connection active, fuse value 0
 * - blown: connection broken, fuse value 1
 */
export type FuseState = 'intact' | 'blown';

/**
 * Information about a single fuse cell for rendering.
 */
export interface FuseCellInfo {
  row: number;
  column: number;
  state: FuseState;
  fuseIndex: number;
  signalName: string;
  isComplement: boolean;
}

/**
 * Information about a product term (horizontal AND line).
 */
export interface ProductTermInfo {
  olmcIndex: number;
  termIndex: number;       // Index within the OLMC
  globalRow: number;       // Row in the fuse matrix
  isActive: boolean;       // A term in use: see productTermInfos for what counts
  booleanExpression?: string;
  /**
   * Set on a row that is no term of an output: the OLMC's enable, clock, reset
   * or preset, or one of the device's own two terms, which act on every register.
   */
  control?: ControlSuffix | PseudoTermRole;
}

/** The GAL22V10's two terms that are no output's: the asynchronous reset and the synchronous preset of all its registers. */
export type PseudoTermRole = 'AR' | 'SP';

/** One of those terms: what it is, the pseudo-macrocell the compiler keeps it under, and its row in the matrix. */
export interface PseudoTermInfo {
  role: PseudoTermRole;
  index: number;
  row: number;
}

/**
 * Information about an input signal column pair.
 */
export interface InputColumnInfo {
  pinNumber: number;
  pinName: string;
  trueColumn: number;      // Column for non-inverted signal
  complementColumn: number; // Column for inverted signal
  isFeedback: boolean;     // Is this a feedback from an OLMC output
}

/**
 * OLMC visualization information.
 */
export interface OLMCDisplayInfo {
  index: number;
  pinNumber: number;
  pinName: string;
  config: OLMCConfig;
  startRow: number;
  numProductTerms: number;
  /** What its first rows hold instead of output terms, in row order. */
  controlRows: readonly ControlSuffix[];
  hasActiveOutput: boolean;
}

/**
 * Layout dimensions calculated for a specific chip type.
 */
export interface ChipInternalsLayout {
  // Overall dimensions
  totalWidth: number;
  totalHeight: number;

  // Input buffer area (left side)
  inputBufferX: number;
  inputBufferWidth: number;

  // AND array area (center)
  andArrayX: number;
  andArrayY: number;
  andArrayWidth: number;
  andArrayHeight: number;
  cellWidth: number;
  cellHeight: number;
  numColumns: number;
  numRows: number;

  // OLMC area (right side)
  olmcAreaX: number;
  olmcBlockWidth: number;

  // Chip package layout
  leftPinX: number;
  rightPinX: number;
  pinWidth: number;
  pinHeight: number;
  pinSpacing: number;
  halfPins: number;
  numPins: number;

  // Gate positions
  andGateWidth: number;
  orGateX: number;
  orGateWidth: number;

  // Chip body bounds
  chipBodyLeft: number;
  chipBodyRight: number;
  chipBodyTop: number;
  chipBodyBottom: number;

  // First pin Y position for consistent pin placement
  firstPinY: number;
}

/**
 * Hover target types for interactive tooltips.
 */
export type HoverTarget =
  | { type: 'fuse'; info: FuseCellInfo }
  | { type: 'productTerm'; info: ProductTermInfo }
  | { type: 'olmc'; info: OLMCDisplayInfo }
  | { type: 'input'; info: InputColumnInfo }
  | null;

/**
 * Level of detail for rendering at different zoom levels.
 */
export type DetailLevel = 'low' | 'medium' | 'high';

/**
 * Get detail level based on zoom scale.
 */
export function getDetailLevel(scale: number): DetailLevel {
  if (scale < 0.5) return 'low';
  if (scale < 1.5) return 'medium';
  return 'high';
}
