/**
 * Screensaver types.
 *
 * The cluster map is a `Uint8Array`, so cluster states are numeric codes
 * rather than a string union: a thousand-entry map of strings would allocate
 * a thousand pointers and defeat the whole point of the typed array.
 *
 * `Canvas2D` and `AudioContextLike` are hand-written structural subsets of
 * the browser types. A real `CanvasRenderingContext2D` and a real
 * `AudioContext` satisfy them, and so does a recording fake - which is what
 * makes the renderer and the synth testable, because jsdom provides neither
 * canvas nor Web Audio and this project deliberately does not polyfill them
 * (see the fakes in src/tools/chiptune/lib/playback/__tests__ for the same
 * approach applied to the song renderer).
 *
 * @module core/screensaver/lib/types
 */

import type { RngState } from "@/core/screensaver/lib/rng";

// =============================================================================
// Cluster states
// =============================================================================

/** Empty space on the disk. */
export const CLUSTER_FREE = 0;
/** Occupied, but not yet in its final place. */
export const CLUSTER_USED = 1;
/** Occupied and settled - below the write frontier. */
export const CLUSTER_OPTIMIZED = 2;
/** System area at the head of the disk; never moves. */
export const CLUSTER_UNMOVABLE = 3;
/** Damaged; never written to. */
export const CLUSTER_BAD = 4;
/** Being read from this instant. */
export const CLUSTER_READING = 5;
/** Being written to this instant. */
export const CLUSTER_WRITING = 6;

export type ClusterState = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Every state, in legend order. */
export const CLUSTER_STATES: readonly ClusterState[] = [
  CLUSTER_OPTIMIZED,
  CLUSTER_USED,
  CLUSTER_FREE,
  CLUSTER_UNMOVABLE,
  CLUSTER_BAD,
  CLUSTER_READING,
  CLUSTER_WRITING,
];

// =============================================================================
// Simulation
// =============================================================================

export type DefragPhase = "scanning" | "seeking" | "reading" | "writing" | "done";

export interface DefragConfig {
  readonly seed: number;
  readonly columns: number;
  readonly rows: number;
  /** Fraction of movable clusters that start occupied. */
  readonly fillRatio: number;
  /** Clusters at the head of the disk that never move. */
  readonly unmovableCount: number;
  /** Damaged clusters sprinkled at random. */
  readonly badCount: number;
}

/** A move in flight: the cluster being relocated, and where it is going. */
export interface PendingMove {
  readonly source: number;
  readonly dest: number;
}

export interface DefragSimulation {
  readonly config: DefragConfig;
  /**
   * The map, mutated in place. `createSimulation` is the only allocator, so a
   * pass boundary reuses the same array rather than churning a new one every
   * few minutes.
   */
  readonly clusters: Uint8Array;
  readonly totalClusters: number;
  phase: DefragPhase;
  /** Write frontier: everything below this index is final. */
  cursor: number;
  /** Head position, in clusters. Fractional while seeking. */
  head: number;
  seekTarget: number;
  pending: PendingMove | null;
  /** Ticks remaining in the current read/write/done hold. */
  holdTicks: number;
  percent: number;
  pass: number;
  rng: RngState;
  /**
   * Indices whose state changed on the last tick - the renderer's dirty list.
   * Mutated in place and cleared at the top of every tick, so a caller must
   * read it before ticking again.
   */
  readonly dirty: number[];
}

/**
 * What the simulation emitted this tick. The audio layer is driven entirely
 * from these, which is what keeps the synth from having to know anything
 * about clusters.
 */
export type DefragEvent =
  | { readonly type: "seek"; readonly distance: number }
  | { readonly type: "read" }
  | { readonly type: "write" }
  | { readonly type: "park" }
  | { readonly type: "complete"; readonly pass: number };

// =============================================================================
// Rendering
// =============================================================================

export interface GridLayout {
  readonly columns: number;
  readonly rows: number;
  /** Cell pitch in CSS pixels, gutter included. Always an integer. */
  readonly cell: number;
  readonly gutter: number;
  readonly originX: number;
  readonly originY: number;
}

/**
 * The subset of `CanvasRenderingContext2D` the renderer touches.
 *
 * Kept minimal on purpose: every method added here is one more thing a test
 * fake has to implement.
 */
export interface Canvas2D {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
}
