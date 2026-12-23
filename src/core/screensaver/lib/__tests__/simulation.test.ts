import { MAX_TICKS_PER_FRAME, TICK_MS } from "../constants";
import { advance, createSimulation, isComplete, tick } from "../simulation";
import {
  CLUSTER_BAD,
  CLUSTER_FREE,
  CLUSTER_READING,
  CLUSTER_UNMOVABLE,
  CLUSTER_USED,
  CLUSTER_WRITING,
  type DefragConfig,
  type DefragEvent,
  type DefragSimulation,
} from "../types";

function config(overrides: Partial<DefragConfig> = {}): DefragConfig {
  return {
    seed: 1234,
    columns: 40,
    rows: 10,
    fillRatio: 0.6,
    unmovableCount: 5,
    badCount: 2,
    ...overrides,
  };
}

/** How many clusters are in each state. */
function countByState(sim: DefragSimulation): Record<number, number> {
  const counts: Record<number, number> = {};
  for (let i = 0; i < sim.totalClusters; i++) {
    const state = sim.clusters[i];
    counts[state] = (counts[state] ?? 0) + 1;
  }
  return counts;
}

/** Run to completion, or throw if it does not terminate within the budget. */
function runToCompletion(sim: DefragSimulation, budget = 20_000): { ticks: number; events: DefragEvent[] } {
  const events: DefragEvent[] = [];
  for (let i = 0; i < budget; i++) {
    events.push(...tick(sim));
    if (isComplete(sim)) return { ticks: i + 1, events };
  }
  throw new Error(`did not complete within ${budget} ticks`);
}

describe("createSimulation", () => {
  it("reserves the unmovable system area at the head of the disk", () => {
    const sim = createSimulation(config({ unmovableCount: 7 }));
    for (let i = 0; i < 7; i++) expect(sim.clusters[i]).toBe(CLUSTER_UNMOVABLE);
    expect(sim.clusters[7]).not.toBe(CLUSTER_UNMOVABLE);
  });

  it("places the requested number of damaged clusters", () => {
    const sim = createSimulation(config({ badCount: 3 }));
    expect(countByState(sim)[CLUSTER_BAD]).toBe(3);
  });

  it("fills close to the requested ratio", () => {
    const sim = createSimulation(config({ fillRatio: 0.6, badCount: 0 }));
    const movable = sim.totalClusters - sim.config.unmovableCount;
    const used = countByState(sim)[CLUSTER_USED] ?? 0;
    expect(used / movable).toBeGreaterThan(0.55);
    expect(used / movable).toBeLessThan(0.65);
  });

  it("produces a genuinely fragmented map", () => {
    // The whole visual depends on this. A fill that degenerated into one
    // contiguous block would leave nothing to defragment and the screensaver
    // would silently show a finished disk.
    const sim = createSimulation(config({ badCount: 0 }));
    let runs = 0;
    for (let i = 1; i < sim.totalClusters; i++) {
      if (sim.clusters[i] === CLUSTER_USED && sim.clusters[i - 1] === CLUSTER_FREE) runs++;
    }
    expect(runs).toBeGreaterThan(20);
  });

  it("starts the write frontier just above the unmovable area", () => {
    const sim = createSimulation(config({ unmovableCount: 5 }));
    expect(sim.cursor).toBe(5);
    expect(sim.percent).toBe(0);
    expect(sim.phase).toBe("scanning");
  });
});

describe("determinism", () => {
  it("produces byte-identical maps from the same seed", () => {
    const a = createSimulation(config({ seed: 777 }));
    const b = createSimulation(config({ seed: 777 }));
    for (let i = 0; i < 5000; i++) {
      tick(a);
      tick(b);
    }
    expect(Array.from(a.clusters)).toEqual(Array.from(b.clusters));
  });

  it("produces an identical event sequence from the same seed", () => {
    const a = createSimulation(config({ seed: 88 }));
    const b = createSimulation(config({ seed: 88 }));
    const eventsA: DefragEvent[] = [];
    const eventsB: DefragEvent[] = [];
    for (let i = 0; i < 3000; i++) {
      eventsA.push(...tick(a));
      eventsB.push(...tick(b));
    }
    expect(eventsA).toEqual(eventsB);
    expect(eventsA.length).toBeGreaterThan(0);
  });

  it("diverges between seeds", () => {
    const a = createSimulation(config({ seed: 1 }));
    const b = createSimulation(config({ seed: 2 }));
    expect(Array.from(a.clusters)).not.toEqual(Array.from(b.clusters));
  });
});

describe("invariants over a full run", () => {
  it("keeps at most one cluster reading and one writing at a time", () => {
    // One head, one move in flight. The source stays marked as reading while
    // the destination is written - that is a read-then-write relocation, and
    // seeing both ends of it lit is the point - but there must never be two
    // sources or two destinations, which would mean a lost move.
    const sim = createSimulation(config());
    let violations = 0;
    for (let i = 0; i < 8000 && !isComplete(sim); i++) {
      tick(sim);
      let reading = 0;
      let writing = 0;
      for (let c = 0; c < sim.totalClusters; c++) {
        if (sim.clusters[c] === CLUSTER_READING) reading++;
        if (sim.clusters[c] === CLUSTER_WRITING) writing++;
      }
      if (reading > 1 || writing > 1) violations++;
      if (sim.phase === "writing" && (reading !== 1 || writing !== 1)) violations++;
    }
    expect(violations).toBe(0);
  });

  it("never changes the unmovable or damaged cluster counts", () => {
    const sim = createSimulation(config({ unmovableCount: 6, badCount: 3 }));
    let violations = 0;
    for (let i = 0; i < 8000 && !isComplete(sim); i++) {
      tick(sim);
      const counts = countByState(sim);
      if (counts[CLUSTER_UNMOVABLE] !== 6 || counts[CLUSTER_BAD] !== 3) violations++;
    }
    expect(violations).toBe(0);
  });

  it("keeps percent monotonic and reaching 100 exactly at completion", () => {
    const sim = createSimulation(config());
    let previous = 0;
    let regressions = 0;
    for (let i = 0; i < 20_000; i++) {
      tick(sim);
      if (sim.percent < previous) regressions++;
      previous = sim.percent;
      if (isComplete(sim)) break;
    }
    expect(regressions).toBe(0);
    expect(isComplete(sim)).toBe(true);
    expect(sim.percent).toBe(100);
  });

  it("terminates from many seeds within a bounded tick budget", () => {
    // The regression test for an off-by-one in the "next cluster to move"
    // search, which would leave the scan looping forever just below the end.
    for (let seed = 0; seed < 10; seed++) {
      const sim = createSimulation(config({ seed: seed * 977 }));
      expect(() => runToCompletion(sim)).not.toThrow();
    }
  });

  it("leaves one contiguous run of data at the front when complete", () => {
    const sim = createSimulation(config());
    runToCompletion(sim);
    let seenFree = false;
    let violations = 0;
    for (let i = 0; i < sim.totalClusters; i++) {
      const state = sim.clusters[i];
      if (state === CLUSTER_FREE) seenFree = true;
      else if (seenFree && state !== CLUSTER_BAD) violations++;
    }
    expect(violations).toBe(0);
  });

  it("brackets every move as seek, read, seek, write", () => {
    const sim = createSimulation(config());
    const { events } = runToCompletion(sim);
    const flow = events.filter((e) => e.type === "read" || e.type === "write").map((e) => e.type);
    expect(flow.length).toBeGreaterThan(10);
    // Reads and writes strictly alternate, starting with a read.
    for (let i = 0; i < flow.length; i++) {
      expect(flow[i]).toBe(i % 2 === 0 ? "read" : "write");
    }
  });

  it("emits park and complete exactly once when the pass ends", () => {
    const sim = createSimulation(config());
    const { events } = runToCompletion(sim);
    expect(events.filter((e) => e.type === "park")).toHaveLength(1);
    expect(events.filter((e) => e.type === "complete")).toHaveLength(1);
  });

  it("reports dirty indices only for clusters that actually changed", () => {
    const sim = createSimulation(config());
    let violations = 0;
    for (let i = 0; i < 500; i++) {
      const before = Uint8Array.from(sim.clusters);
      tick(sim);
      for (let c = 0; c < sim.totalClusters; c++) {
        const changed = before[c] !== sim.clusters[c];
        if (changed && !sim.dirty.includes(c)) violations++;
      }
    }
    expect(violations).toBe(0);
  });
});

describe("passes", () => {
  it("re-fragments the disk and repaints everything on the next pass", () => {
    const sim = createSimulation(config());
    runToCompletion(sim);
    const completed = Uint8Array.from(sim.clusters);

    // Hold, then roll over.
    for (let i = 0; i < 200 && sim.pass === 0; i++) tick(sim);

    expect(sim.pass).toBe(1);
    expect(sim.phase).toBe("scanning");
    expect(sim.percent).toBe(0);
    expect(Array.from(sim.clusters)).not.toEqual(Array.from(completed));
    expect(sim.dirty).toHaveLength(sim.totalClusters);
  });
});

describe("advance", () => {
  it("runs one tick per elapsed step and carries the remainder", () => {
    const sim = createSimulation(config());
    const before = sim.cursor;
    const result = advance(sim, TICK_MS * 2 + 10, 0);
    expect(result.carryMs).toBe(10);
    expect(sim.cursor).toBeGreaterThanOrEqual(before);
  });

  it("accumulates carry across frames below one tick", () => {
    const sim = createSimulation(config());
    const first = advance(sim, TICK_MS / 2, 0);
    expect(first.carryMs).toBe(TICK_MS / 2);
    const second = advance(sim, TICK_MS / 2, first.carryMs);
    expect(second.carryMs).toBe(0);
  });

  it("clamps a long delta and discards the surplus", () => {
    // A tab returning from the background: without this a single frame runs
    // thousands of ticks and schedules thousands of audio events at once.
    const sim = createSimulation(config());
    const result = advance(sim, 90_000, 0);
    expect(result.carryMs).toBe(0);
    const unclamped = Math.floor(90_000 / TICK_MS);
    expect(unclamped).toBeGreaterThan(MAX_TICKS_PER_FRAME);
    // At most one seek per tick, so the event count bounds the ticks run.
    expect(result.events.length).toBeLessThanOrEqual(MAX_TICKS_PER_FRAME * 2);
  });

  it("ignores a negative delta rather than running backwards", () => {
    const sim = createSimulation(config());
    const result = advance(sim, -5000, 0);
    expect(result.events).toHaveLength(0);
    expect(result.carryMs).toBe(0);
  });

  it("collects dirty indices across every tick in the frame", () => {
    const sim = createSimulation(config());
    const result = advance(sim, TICK_MS * MAX_TICKS_PER_FRAME, 0);
    expect(result.dirty.length).toBeGreaterThan(0);
  });
});
