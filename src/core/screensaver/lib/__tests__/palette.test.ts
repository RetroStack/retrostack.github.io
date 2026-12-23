import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BAD_CLUSTER_CROSS, CLUSTER_STYLES, LEGEND_ENTRIES, WIN95 } from "../palette";
import type { ClusterState } from "../types";

/**
 * Every state. Written as a record so that a state added to the type fails
 * the typecheck here until it is listed.
 */
const EVERY_STATE: Record<ClusterState, true> = { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true };
const CLUSTER_STATES = Object.keys(EVERY_STATE).map(Number) as ClusterState[];

const HEX = /^#[0-9a-f]{6}$/;

describe("CLUSTER_STYLES", () => {
  it("covers every cluster state", () => {
    for (const state of CLUSTER_STATES) {
      expect(CLUSTER_STYLES[state]).toBeDefined();
    }
    expect(Object.keys(CLUSTER_STYLES)).toHaveLength(CLUSTER_STATES.length);
  });

  it("uses well-formed lowercase hex for every fill and edge", () => {
    for (const state of CLUSTER_STATES) {
      const style = CLUSTER_STYLES[state];
      expect(style.fill).toMatch(HEX);
      if (style.edge !== null) expect(style.edge).toMatch(HEX);
    }
  });

  it("gives every state a distinct fill", () => {
    // Two states sharing a colour would be indistinguishable on the map, and
    // the legend would be describing a difference nobody can see.
    const fills = CLUSTER_STATES.map((state) => CLUSTER_STYLES[state].fill);
    expect(new Set(fills).size).toBe(fills.length);
  });
});

describe("LEGEND_ENTRIES", () => {
  it("has one entry per cluster state, with no duplicates", () => {
    const states = LEGEND_ENTRIES.map((entry) => entry.state);
    expect(new Set(states)).toEqual(new Set<ClusterState>(CLUSTER_STATES));
    expect(states).toHaveLength(CLUSTER_STATES.length);
  });

  it("references only states that have a style", () => {
    for (const entry of LEGEND_ENTRIES) {
      expect(CLUSTER_STYLES[entry.state]).toBeDefined();
    }
  });

  it("labels every entry with non-empty text", () => {
    for (const entry of LEGEND_ENTRIES) {
      expect(entry.label.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("WIN95 chrome", () => {
  it("is well-formed hex throughout", () => {
    for (const value of Object.values(WIN95)) {
      expect(value).toMatch(HEX);
    }
    expect(BAD_CLUSTER_CROSS).toMatch(HEX);
  });

  it("keeps the documented system-palette values", () => {
    // These are the ones that are certain, and the ones a reader is most
    // likely to "tidy" into a design token by mistake.
    expect(WIN95.face).toBe("#c0c0c0");
    expect(WIN95.captionStart).toBe("#000080");
    expect(WIN95.captionEnd).toBe("#1084d0");
    expect(WIN95.shadow).toBe("#808080");
  });

  it("names a font stack that needs no web font", () => {
    // The stack lives in the stylesheet, on the class the overlay wears.
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const stack = /\.win95 \{[^}]*?font-family: ([^;]+);/.exec(css)?.[1] ?? "";

    expect(stack).toContain('"MS Sans Serif"');
    expect(stack).toContain("Tahoma");
    expect(stack).toMatch(/sans-serif$/);
  });
});
