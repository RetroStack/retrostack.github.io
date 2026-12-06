/** @jest-environment node */
import {
  formatRefList,
  isMarkState,
  MARK_STATES,
  MARK_STYLES,
  markLabel,
  markOverlay,
  markParams,
  marksByState,
  parseRefList,
  readMarks,
  type MarkState,
} from "@/tools/schematics/lib/viewer/partMarks";

const BOUNDS = { minX: 0, minY: 0, maxX: 4, maxY: 2 };

describe("MARK_STATES", () => {
  it("keeps the harness's codes: the index is the state a harness link carries", () => {
    expect(MARK_STATES).toEqual(["suspect", "undecided", "not-tested", "partly-tested", "tested-good", "seen-working", "by-eye", "not-reached"]);
  });

  it("tells a state from any other text", () => {
    expect(isMarkState("by-eye")).toBe(true);
    expect(isMarkState("good")).toBe(false);
  });
});

describe("MARK_STYLES", () => {
  it("draws problems red and orange with a thicker outline, pending yellow, passed green, unreached grey", () => {
    expect(MARK_STYLES.suspect.board.stroke).toEqual([255, 40, 40, 1]);
    expect(MARK_STYLES.undecided.board.stroke).toEqual([255, 149, 0, 1]);
    expect(MARK_STYLES.suspect.lineWidth).toBe(3);
    expect(MARK_STYLES.undecided.lineWidth).toBe(3);
    expect(MARK_STYLES["partly-tested"].board.stroke).toEqual([255, 214, 10, 1]);
    expect(MARK_STYLES["tested-good"].board.stroke).toEqual([52, 199, 89, 1]);
    expect(MARK_STYLES["not-reached"].board.stroke).toEqual([142, 142, 147, 1]);
    expect(MARK_STYLES["tested-good"].lineWidth).toBe(2);
  });

  it("tells unchecked from pending: the same yellow, but hollow", () => {
    expect(MARK_STYLES["not-tested"].board.stroke).toEqual(MARK_STYLES["partly-tested"].board.stroke);
    expect(MARK_STYLES["not-tested"].board.fill[3]).toBe(0);
    expect(MARK_STYLES["partly-tested"].board.fill[3]).toBeGreaterThan(0);
  });

  it("uses darker tones on the schematic's light paper", () => {
    for (const state of MARK_STATES) {
      const [r, g, b] = MARK_STYLES[state].schematic.stroke;
      const [br, bg, bb] = MARK_STYLES[state].board.stroke;
      expect(r + g + b).toBeLessThan(br + bg + bb);
    }
  });
});

describe("parseRefList", () => {
  it("expands runs in the order written, never sorted", () => {
    expect(parseRefList("Z3.J4.Q1-3", ".", true)).toEqual({ ok: true, refs: ["Z3", "J4", "Q1", "Q2", "Q3"] });
  });

  it("refuses, strictly, what is not a part or a run, and says which", () => {
    expect(parseRefList("Z1.z2", ".", true)).toEqual({ ok: false, reason: "z2 is not a part or a run of parts" });
    expect(parseRefList("Z01", ".", true)).toEqual({ ok: false, reason: "Z01 is not a part or a run of parts" });
    expect(parseRefList("Z1..Z2", ".", true)).toEqual({ ok: false, reason: "has an empty part" });
    expect(parseRefList("Z5-3", ".", true)).toEqual({ ok: false, reason: "Z5-3 does not count up" });
    expect(parseRefList("Z5-5", ".", true)).toEqual({ ok: false, reason: "Z5-5 does not count up" });
    expect(parseRefList("Z1-1001", ".", true)).toEqual({ ok: false, reason: "Z1-1001 is longer than 1000 parts" });
    expect(parseRefList("Z1-3.Z2", ".", true)).toEqual({ ok: false, reason: "names Z2 twice" });
  });

  it("takes, leniently, any other token as one reference and a repeat once", () => {
    expect(parseRefList("TP1a,Z1-2,Z2, ,c3", ",", false)).toEqual({ ok: true, refs: ["TP1a", "Z1", "Z2", "c3"] });
    expect(parseRefList("Z5-3", ",", false)).toEqual({ ok: true, refs: ["Z5-3"] });
  });

  it("allows a run of exactly 1000 parts", () => {
    const list = parseRefList("Z1-1000", ".", true);
    expect(list.ok && list.refs.length).toBe(1000);
  });
});

describe("formatRefList", () => {
  it("writes references as runs in natural order", () => {
    expect(formatRefList(["Z3", "Z10", "Z1", "Z2", "C5", "J4"], ",")).toBe("C5,J4,Z1-3,Z10");
  });

  it("joins only numbered references with the same prefix, and keeps the others as they are", () => {
    expect(formatRefList(["R1", "RN2", "R2", "TP1a", "Z1"], ",")).toBe("R1-2,RN2,TP1a,Z1");
  });

  it("reads back what parseRefList gives", () => {
    const refs = ["SW1", "SW2", "SW3", "Z4", "Z1", "Z2"];
    const text = formatRefList(refs, ".");
    expect(text).toBe("SW1-3.Z1-2.Z4");
    const list = parseRefList(text, ".", true);
    expect(list.ok && [...list.refs].sort()).toEqual([...refs].sort());
  });
});

describe("marks and their parameters", () => {
  const marks = new Map<string, MarkState>([
    ["Z20", "suspect"],
    ["Z19", "suspect"],
    ["Z1", "tested-good"],
    ["Z2", "tested-good"],
    ["Y1", "not-reached"],
  ]);

  it("groups the parts by state, in the order of the states", () => {
    expect(marksByState(marks)).toEqual({ suspect: ["Z19", "Z20"], "tested-good": ["Z1", "Z2"], "not-reached": ["Y1"] });
    expect(Object.keys(marksByState(marks))).toEqual(["suspect", "tested-good", "not-reached"]);
  });

  it("writes one parameter per state present", () => {
    expect(markParams(marks)).toEqual(["suspect:Z19-20", "tested-good:Z1-2", "not-reached:Y1"]);
    expect(markParams(new Map())).toEqual([]);
  });

  it("reads parameters back: unknown states dropped, parts the project lacks skipped, the later parameter wins", () => {
    const hasPart = (ref: string) => ref !== "Z99";
    const read = readMarks(["suspect:Z19-20,Z99", "glowing:Z5", "tested-good:Z1-2", "nonsense", "tested-good:Z20"], hasPart);
    expect([...read]).toEqual([
      ["Z19", "suspect"],
      ["Z20", "tested-good"],
      ["Z1", "tested-good"],
      ["Z2", "tested-good"],
    ]);
  });

  it("round-trips through the parameters", () => {
    const sorted = (m: ReadonlyMap<string, MarkState>) => [...m].sort(([a], [b]) => a.localeCompare(b));
    expect(sorted(readMarks(markParams(marks), () => true))).toEqual(sorted(marks));
  });
});

describe("markOverlay and markLabel", () => {
  it("boxes a part in the pane's tone with the state's outline", () => {
    expect(markOverlay("suspect", BOUNDS, "board")).toEqual({ kind: "box", bounds: BOUNDS, stroke: [255, 40, 40, 1], fill: [255, 40, 40, 0.4], lineWidth: 3 });
    expect(markOverlay("tested-good", BOUNDS, "schematic")).toEqual({
      kind: "box",
      bounds: BOUNDS,
      stroke: MARK_STYLES["tested-good"].schematic.stroke,
      fill: MARK_STYLES["tested-good"].schematic.fill,
      lineWidth: 2,
    });
  });

  it("names a state, and nothing for a part without one", () => {
    expect(markLabel("by-eye")).toBe("Checked by eye");
    expect(markLabel(undefined)).toBe("");
  });
});
