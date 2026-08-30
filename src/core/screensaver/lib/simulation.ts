/**
 * The defragmentation simulation.
 *
 * A pure, deterministic state machine over a `Uint8Array` disk map. No React,
 * no DOM, no clock of its own - the caller decides how much time has passed
 * and the simulation steps in fixed increments. Given a seed it produces
 * byte-identical maps and event sequences every run, which is what makes it
 * testable at all.
 *
 * The look of the thing falls out of the algorithm rather than being
 * scripted. Early on the write frontier is near the front of the disk and the
 * nearest cluster worth moving is far away, so the head makes long strokes and
 * blocks visibly leap across the map. As the frontier climbs the source gets
 * closer, the motion tightens into short hops, and the front fills with a
 * solid mass. That progression is the whole aesthetic.
 *
 * @module core/screensaver/lib/simulation
 */

import {
  COMPLETE_HOLD_TICKS,
  MAX_TICKS_PER_FRAME,
  SCAN_CLUSTERS_PER_TICK,
  SEEK_STROKE_DIVISOR,
  TICK_MS,
} from "@/core/screensaver/lib/constants";
import { createRng, nextFloat, nextInt, nextRange } from "@/core/screensaver/lib/rng";
import {
  CLUSTER_BAD,
  CLUSTER_FREE,
  CLUSTER_OPTIMIZED,
  CLUSTER_READING,
  CLUSTER_UNMOVABLE,
  CLUSTER_USED,
  CLUSTER_WRITING,
  type DefragConfig,
  type DefragEvent,
  type DefragSimulation,
} from "@/core/screensaver/lib/types";

/** Mean file length in clusters is 1/RATE; 0.28 gives roughly 3.5. */
const FILE_LENGTH_RATE = 0.28;
const MAX_FILE_LENGTH = 24;
/** Give up placing an extent after this many probes rather than spinning. */
const MAX_PLACEMENT_PROBES = 64;

/**
 * Lay down a fragmented disk.
 *
 * Files are drawn from a geometric length distribution and then deliberately
 * broken into two to four extents scattered across the free space. A simple
 * "fill the first N clusters" would produce an already-defragmented disk and
 * there would be nothing to watch, so the interleaving here is the feature -
 * it is asserted in the tests rather than left to look right by chance.
 */
function fragmentFill(sim: DefragSimulation): void {
  const { clusters, totalClusters, config, rng } = sim;
  const movable = totalClusters - config.unmovableCount;
  const target = Math.round(movable * config.fillRatio);
  let placed = 0;

  while (placed < target) {
    const remaining = target - placed;
    const drawn = 1 + Math.floor(-Math.log(1 - nextFloat(rng)) / FILE_LENGTH_RATE);
    const fileLength = Math.min(drawn, MAX_FILE_LENGTH, remaining);
    const extents = Math.min(fileLength, nextRange(rng, 1, 4));
    const perExtent = Math.max(1, Math.floor(fileLength / extents));

    let written = 0;
    for (let extent = 0; extent < extents && written < fileLength; extent++) {
      const length = extent === extents - 1 ? fileLength - written : Math.min(perExtent, fileLength - written);
      written += placeExtent(sim, length);
    }

    if (written === 0) break; // The disk is full; nothing more will fit.
    placed += written;
  }

  // Damaged clusters land last so they cannot be overwritten by the fill.
  for (let i = 0; i < config.badCount; i++) {
    const index = findFreeFrom(clusters, nextInt(rng, totalClusters), config.unmovableCount);
    if (index >= 0) clusters[index] = CLUSTER_BAD;
  }
}

/**
 * Place up to `length` clusters starting at a random free position, probing
 * forward with wraparound. Returns how many were actually written.
 */
function placeExtent(sim: DefragSimulation, length: number): number {
  const { clusters, totalClusters, config, rng } = sim;
  const movable = totalClusters - config.unmovableCount;
  if (movable <= 0 || length <= 0) return 0;

  for (let probe = 0; probe < MAX_PLACEMENT_PROBES; probe++) {
    const start = config.unmovableCount + nextInt(rng, movable);
    if (clusters[start] !== CLUSTER_FREE) continue;

    let written = 0;
    for (let i = start; i < totalClusters && written < length; i++) {
      if (clusters[i] !== CLUSTER_FREE) break;
      clusters[i] = CLUSTER_USED;
      written++;
    }
    if (written > 0) return written;
  }
  return 0;
}

/** The first free cluster at or after `from`, wrapping once. -1 if none. */
function findFreeFrom(clusters: Uint8Array, from: number, floor: number): number {
  const total = clusters.length;
  for (let step = 0; step < total; step++) {
    const index = floor + ((from - floor + step + total) % Math.max(1, total - floor));
    if (index < total && clusters[index] === CLUSTER_FREE) return index;
  }
  return -1;
}

/** Whether a cluster is settled and must never be touched again. */
function isFinal(state: number): boolean {
  return state === CLUSTER_OPTIMIZED || state === CLUSTER_UNMOVABLE || state === CLUSTER_BAD;
}

/** Reset a simulation in place for a fresh pass, reusing its cluster array. */
function reset(sim: DefragSimulation, seed: number): void {
  sim.clusters.fill(CLUSTER_FREE);
  sim.clusters.fill(CLUSTER_UNMOVABLE, 0, sim.config.unmovableCount);
  sim.rng = createRng(seed);
  sim.phase = "scanning";
  sim.cursor = sim.config.unmovableCount;
  sim.head = 0;
  sim.seekTarget = 0;
  sim.pending = null;
  sim.holdTicks = 0;
  sim.percent = 0;
  fragmentFill(sim);
}

/** Build a simulation. The only place a cluster array is allocated. */
export function createSimulation(config: DefragConfig): DefragSimulation {
  const totalClusters = config.columns * config.rows;
  const sim: DefragSimulation = {
    config,
    clusters: new Uint8Array(totalClusters),
    totalClusters,
    phase: "scanning",
    cursor: config.unmovableCount,
    head: 0,
    seekTarget: 0,
    pending: null,
    holdTicks: 0,
    percent: 0,
    pass: 0,
    rng: createRng(config.seed),
    dirty: [],
  };
  reset(sim, config.seed);
  return sim;
}

/** Mark a cluster changed so the renderer repaints only what moved. */
function mark(sim: DefragSimulation, index: number, state: number): void {
  sim.clusters[index] = state;
  sim.dirty.push(index);
}

/** The next cluster above `from` that still needs relocating. -1 if none. */
function findNextUsed(sim: DefragSimulation, from: number): number {
  for (let i = from; i < sim.totalClusters; i++) {
    if (sim.clusters[i] === CLUSTER_USED) return i;
  }
  return -1;
}

/**
 * Advance the simulation by exactly one fixed step.
 *
 * Returns the events emitted this tick; the audio layer is driven entirely
 * from these, which is what keeps the synth from knowing anything about
 * clusters.
 */
export function tick(sim: DefragSimulation): readonly DefragEvent[] {
  sim.dirty.length = 0;
  const events: DefragEvent[] = [];

  switch (sim.phase) {
    case "scanning":
      scan(sim, events);
      break;
    case "seeking":
      seek(sim, events);
      break;
    case "reading":
      hold(sim, events, "read");
      break;
    case "writing":
      hold(sim, events, "write");
      break;
    case "done":
      finish(sim);
      break;
  }

  sim.percent = progress(sim);
  return events;
}

function scan(sim: DefragSimulation, events: DefragEvent[]): void {
  for (let step = 0; step < SCAN_CLUSTERS_PER_TICK; step++) {
    if (sim.cursor >= sim.totalClusters) {
      complete(sim, events);
      return;
    }

    const state = sim.clusters[sim.cursor];

    if (isFinal(state)) {
      sim.cursor++;
      continue;
    }

    if (state === CLUSTER_USED) {
      // Already where it belongs. Promoting in place is free and silent, and
      // it is why the run visibly accelerates as the frontier climbs.
      mark(sim, sim.cursor, CLUSTER_OPTIMIZED);
      sim.cursor++;
      continue;
    }

    // A hole at the frontier: pull the next occupied cluster down into it.
    const source = findNextUsed(sim, sim.cursor + 1);
    if (source < 0) {
      complete(sim, events);
      return;
    }

    sim.pending = { source, dest: sim.cursor };
    sim.seekTarget = source;
    sim.phase = "seeking";
    events.push({ type: "seek", distance: Math.abs(source - sim.head) });
    return;
  }
}

function seek(sim: DefragSimulation, events: DefragEvent[]): void {
  const stride = Math.max(1, sim.totalClusters / SEEK_STROKE_DIVISOR);
  const delta = sim.seekTarget - sim.head;

  if (Math.abs(delta) <= stride) {
    sim.head = sim.seekTarget;
  } else {
    sim.head += Math.sign(delta) * stride;
    return;
  }

  if (!sim.pending) {
    sim.phase = "scanning";
    return;
  }

  if (sim.head === sim.pending.source) {
    sim.phase = "reading";
    sim.holdTicks = nextRange(sim.rng, 2, 4);
    mark(sim, sim.pending.source, CLUSTER_READING);
    events.push({ type: "read" });
  } else {
    sim.phase = "writing";
    sim.holdTicks = nextRange(sim.rng, 2, 5);
    mark(sim, sim.pending.dest, CLUSTER_WRITING);
    events.push({ type: "write" });
  }
}

function hold(sim: DefragSimulation, events: DefragEvent[], kind: "read" | "write"): void {
  sim.holdTicks--;
  if (sim.holdTicks > 0) return;

  const pending = sim.pending;
  if (!pending) {
    sim.phase = "scanning";
    return;
  }

  if (kind === "read") {
    sim.seekTarget = pending.dest;
    sim.phase = "seeking";
    events.push({ type: "seek", distance: Math.abs(pending.dest - sim.head) });
    return;
  }

  // Commit the move: the destination is now settled, the source is free.
  mark(sim, pending.dest, CLUSTER_OPTIMIZED);
  mark(sim, pending.source, CLUSTER_FREE);
  sim.pending = null;
  sim.cursor++;
  sim.phase = "scanning";
}

function complete(sim: DefragSimulation, events: DefragEvent[]): void {
  sim.cursor = sim.totalClusters;
  sim.phase = "done";
  sim.holdTicks = COMPLETE_HOLD_TICKS;
  events.push({ type: "park" });
  events.push({ type: "complete", pass: sim.pass });
}

function finish(sim: DefragSimulation): void {
  sim.holdTicks--;
  if (sim.holdTicks > 0) return;
  sim.pass++;
  reset(sim, sim.config.seed + sim.pass);
  // Every cluster changed, so the renderer must repaint the whole map.
  sim.dirty.length = 0;
  for (let i = 0; i < sim.totalClusters; i++) sim.dirty.push(i);
}

/**
 * Progress through the movable region.
 *
 * Measured against the movable clusters rather than the whole disk: the
 * unmovable system area is never work to be done, so counting it would make
 * the bar open at a few percent on the first tick instead of at zero.
 */
function progress(sim: DefragSimulation): number {
  const movable = sim.totalClusters - sim.config.unmovableCount;
  if (movable <= 0) return 100;
  const done = sim.cursor - sim.config.unmovableCount;
  return Math.max(0, Math.min(100, Math.floor((done * 100) / movable)));
}

/** Whether the current pass has reached its completion hold. */
export function isComplete(sim: DefragSimulation): boolean {
  return sim.phase === "done";
}

/**
 * Run however many fixed steps `elapsedMs` covers, carrying the remainder.
 *
 * Clamped to `MAX_TICKS_PER_FRAME`, discarding the surplus rather than
 * queueing it: a tab returning from the background carries a delta of a
 * minute or more, and catching up on it would run thousands of ticks and
 * schedule thousands of audio events in one synchronous block.
 */
export function advance(
  sim: DefragSimulation,
  elapsedMs: number,
  carryMs: number,
): { events: DefragEvent[]; carryMs: number; dirty: number[] } {
  const budget = carryMs + Math.max(0, elapsedMs);
  const wanted = Math.floor(budget / TICK_MS);
  const steps = Math.min(wanted, MAX_TICKS_PER_FRAME);

  const events: DefragEvent[] = [];
  const dirty: number[] = [];
  for (let i = 0; i < steps; i++) {
    events.push(...tick(sim));
    dirty.push(...sim.dirty);
  }

  return {
    events,
    // A clamped frame drops its backlog; an unclamped one keeps the remainder.
    carryMs: wanted > steps ? 0 : budget - steps * TICK_MS,
    dirty,
  };
}

/** Count clusters by state. Used by tests and by the status bar. */
export function countByState(sim: DefragSimulation): Record<number, number> {
  const counts: Record<number, number> = {};
  for (let i = 0; i < sim.totalClusters; i++) {
    const state = sim.clusters[i];
    counts[state] = (counts[state] ?? 0) + 1;
  }
  return counts;
}
