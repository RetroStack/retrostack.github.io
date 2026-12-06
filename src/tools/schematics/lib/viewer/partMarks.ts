import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { strNumCompare } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { Overlay } from "@/tools/schematics/lib/render/core/canvasRenderer";

/**
 * The states a diagnosis gives a part, in the order of the TRS-80 Model I Test Harness's
 * `Diagnosis::PartState`: the index is the harness's code. Never reorder: harness links carry
 * the codes.
 */
export const MARK_STATES = ["suspect", "undecided", "not-tested", "partly-tested", "tested-good", "seen-working", "by-eye", "not-reached"] as const;

export type MarkState = (typeof MARK_STATES)[number];

/** A diagnosis state for each marked part, by reference. */
export type PartMarks = ReadonlyMap<string, MarkState>;

export type MarkPane = "board" | "schematic";

interface MarkTone {
  stroke: Rgba;
  fill: Rgba;
}

export interface MarkStyle {
  label: string;
  /** On the board's dark navy. */
  board: MarkTone;
  /** On the schematic's light paper: darker, so that yellow and green still read. */
  schematic: MarkTone;
  /** Outline width in CSS pixels: the states that call for action are drawn thicker. */
  lineWidth: number;
}

const RED: Rgba = [255, 40, 40, 1];
const ORANGE: Rgba = [255, 149, 0, 1];
const YELLOW: Rgba = [255, 214, 10, 1];
const GREEN: Rgba = [52, 199, 89, 1];
const GREY: Rgba = [142, 142, 147, 1];
const PAPER_RED: Rgba = [200, 16, 16, 1];
const PAPER_ORANGE: Rgba = [214, 102, 0, 1];
const PAPER_YELLOW: Rgba = [184, 134, 11, 1];
const PAPER_GREEN: Rgba = [30, 130, 55, 1];
const PAPER_GREY: Rgba = [99, 99, 102, 1];

const alpha = (color: Rgba, a: number): Rgba => [color[0], color[1], color[2], a];
const tone = (color: Rgba, fill: number): MarkTone => ({ stroke: color, fill: alpha(color, fill) });
const style = (label: string, board: Rgba, paper: Rgba, fill: number, lineWidth = 2): MarkStyle => ({
  label,
  board: tone(board, fill),
  schematic: tone(paper, fill),
  lineWidth,
});

export const MARK_STYLES: Readonly<Record<MarkState, MarkStyle>> = {
  suspect: style("Suspect", RED, PAPER_RED, 0.4, 3),
  undecided: style("Undecided", ORANGE, PAPER_ORANGE, 0.35, 3),
  "not-tested": style("Not tested", YELLOW, PAPER_YELLOW, 0),
  "partly-tested": style("Partly tested", YELLOW, PAPER_YELLOW, 0.3),
  "tested-good": style("Tested good", GREEN, PAPER_GREEN, 0.25),
  "seen-working": style("Seen working", GREEN, PAPER_GREEN, 0.25),
  "by-eye": style("Checked by eye", GREEN, PAPER_GREEN, 0.25),
  "not-reached": style("Not reached", GREY, PAPER_GREY, 0.2),
};

export function isMarkState(text: string): text is MarkState {
  return (MARK_STATES as readonly string[]).includes(text);
}

/** At most this many references in one run such as `Z1-1000`. */
export const MAX_RUN_REFS = 1000;

const RUN = /^([A-Z]+)(0|[1-9]\d*)(?:-(0|[1-9]\d*))?$/;
const LENIENT_RUN = /^([A-Za-z]+)(0|[1-9]\d*)(?:-(0|[1-9]\d*))?$/;
const NUMBERED = /^([A-Za-z]+)(0|[1-9]\d*)$/;

export type RefList = { ok: true; refs: string[] } | { ok: false; reason: string };

/**
 * References from a list of runs such as `J4.Q1-6.Z1-76`, in the order written.
 *
 * Strict (a harness link): every token must be PREFIX FIRST or PREFIX FIRST-LAST with an upper-case
 * prefix, LAST above FIRST, no run longer than {@link MAX_RUN_REFS}, and no reference twice.
 * Lenient (the viewer's own address): a token that is not such a run is taken as one reference, and a
 * reference given twice counts once.
 */
export function parseRefList(text: string, sep: string, strict: boolean): RefList {
  const refs: string[] = [];
  const seen = new Set<string>();
  for (const token of text.split(sep)) {
    const run = (strict ? RUN : LENIENT_RUN).exec(token);
    let expanded: string[];
    if (run && run[3] !== undefined) {
      const first = Number(run[2]);
      const last = Number(run[3]);
      if (last <= first || last - first + 1 > MAX_RUN_REFS) {
        if (strict) return { ok: false, reason: last <= first ? `${token} does not count up` : `${token} is longer than ${MAX_RUN_REFS} parts` };
        expanded = [token];
      } else {
        expanded = Array.from({ length: last - first + 1 }, (_, i) => `${run[1]}${first + i}`);
      }
    } else if (run) {
      expanded = [token];
    } else {
      if (strict) return { ok: false, reason: token === "" ? "has an empty part" : `${token} is not a part or a run of parts` };
      if (token.trim() === "") continue;
      expanded = [token.trim()];
    }
    for (const ref of expanded) {
      if (seen.has(ref)) {
        if (strict) return { ok: false, reason: `names ${ref} twice` };
        continue;
      }
      seen.add(ref);
      refs.push(ref);
    }
  }
  return { ok: true, refs };
}

/** References as runs, in natural order: `["Z3", "Z1", "Z2", "C5"]` is `C5,Z1-3`. */
export function formatRefList(refs: readonly string[], sep: string): string {
  const sorted = [...new Set(refs)].sort(strNumCompare);
  const out: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    const head = NUMBERED.exec(sorted[i]);
    let j = i;
    if (head) {
      while (j + 1 < sorted.length && sorted[j + 1] === `${head[1]}${Number(head[2]) + (j + 1 - i)}`) j++;
    }
    out.push(j > i && head ? `${sorted[i]}-${Number(head[2]) + (j - i)}` : sorted[i]);
    i = j + 1;
  }
  return out.join(sep);
}

/** The parts of each state present, references in natural order, states in {@link MARK_STATES} order. */
export function marksByState(marks: PartMarks): Partial<Record<MarkState, string[]>> {
  const byState: Partial<Record<MarkState, string[]>> = {};
  for (const state of MARK_STATES) {
    const refs = [...marks].filter(([, s]) => s === state).map(([ref]) => ref);
    if (refs.length > 0) byState[state] = refs.sort(strNumCompare);
  }
  return byState;
}

/** The viewer's `mark` parameters: one per state present, as `suspect:Z19,Z20`. */
export function markParams(marks: PartMarks): string[] {
  return Object.entries(marksByState(marks)).map(([state, refs]) => `${state}:${formatRefList(refs, ",")}`);
}

/**
 * Marks from `mark` parameters. A parameter with an unknown state is dropped, references the project
 * does not have are skipped, and a part named by two parameters takes the later one.
 */
export function readMarks(values: readonly string[], hasPart: (ref: string) => boolean): Map<string, MarkState> {
  const marks = new Map<string, MarkState>();
  for (const value of values) {
    const colon = value.indexOf(":");
    if (colon < 0) continue;
    const state = value.slice(0, colon);
    if (!isMarkState(state)) continue;
    const list = parseRefList(value.slice(colon + 1), ",", false);
    if (!list.ok) continue;
    for (const ref of list.refs) {
      if (hasPart(ref)) marks.set(ref, state);
    }
  }
  return marks;
}

/** A coloured box around a marked part, in the pane's tone. */
export function markOverlay(state: MarkState, bounds: Bounds, pane: MarkPane): Overlay {
  const { stroke, fill } = MARK_STYLES[state][pane];
  return { kind: "box", bounds, stroke, fill, lineWidth: MARK_STYLES[state].lineWidth };
}

/** What a state is called, or "" for a part without a mark. */
export function markLabel(state: MarkState | undefined): string {
  return state ? MARK_STYLES[state].label : "";
}
