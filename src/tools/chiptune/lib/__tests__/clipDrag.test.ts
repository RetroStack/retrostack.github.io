import { createTargetRow, dragTargetRow, nextClipRow, snapLabel, SNAP_DIVISIONS } from "../clipDrag";
import type { Clip } from "@/tools/chiptune/lib/types";

function clip(id: string, startRow: number): Clip {
  return { id, patternId: "p1", startRow, loopMode: "untilNext", repeats: 1, transposeSemitones: 0 };
}

const SIBLINGS = [clip("a", 0), clip("b", 32), clip("c", 64)];

describe("dragTargetRow", () => {
  it("snaps the drop to the grid", () => {
    expect(dragTargetRow({ originRow: 0, deltaRows: 5, snapDivision: 4, siblings: [], clipId: "a" })).toBe(4);
    expect(dragTargetRow({ originRow: 0, deltaRows: 6, snapDivision: 4, siblings: [], clipId: "a" })).toBe(8);
  });

  it("does not drag a clip before the start of the song", () => {
    expect(dragTargetRow({ originRow: 4, deltaRows: -100, snapDivision: 4, siblings: [], clipId: "a" })).toBe(0);
  });

  it("refuses a row another clip already starts on", () => {
    // Dropping "a" onto "b" would displace it; staying put is the honest answer.
    expect(dragTargetRow({ originRow: 0, deltaRows: 32, snapDivision: 4, siblings: SIBLINGS, clipId: "a" })).toBe(0);
  });

  it("ignores the clip's own start row when checking", () => {
    expect(dragTargetRow({ originRow: 32, deltaRows: 0, snapDivision: 4, siblings: SIBLINGS, clipId: "b" })).toBe(32);
  });

  it("allows a free row between two clips", () => {
    expect(dragTargetRow({ originRow: 0, deltaRows: 48, snapDivision: 16, siblings: SIBLINGS, clipId: "a" })).toBe(48);
  });

  it("moves by whole rows when snapping is off", () => {
    expect(dragTargetRow({ originRow: 10, deltaRows: 2.4, snapDivision: 0, siblings: [], clipId: "a" })).toBe(12);
  });
});

describe("createTargetRow", () => {
  it("snaps a new clip to the grid", () => {
    expect(createTargetRow(19, 16, [])).toBe(16);
  });

  it("declines a row that is already the start of a clip", () => {
    expect(createTargetRow(32, 16, SIBLINGS)).toBeNull();
  });

  it("never starts a clip before the song", () => {
    expect(createTargetRow(-20, 16, [])).toBe(0);
  });
});

describe("snapLabel", () => {
  it("names the musical divisions rather than showing raw rows", () => {
    expect(snapLabel(0, 16)).toBe("Off");
    expect(snapLabel(4, 16)).toBe("Beat");
    expect(snapLabel(16, 16)).toBe("Bar");
    expect(snapLabel(2, 16)).toBe("1/2");
  });

  it("treats anything at or beyond a bar as a bar", () => {
    expect(snapLabel(32, 16)).toBe("Bar");
  });

  it("offers a division for every option in the toolbar", () => {
    for (const division of SNAP_DIVISIONS) {
      expect(snapLabel(division, 16)).toBeTruthy();
    }
  });
});

// A lane takes a new clip from a click on it. Without a pointer the clip needs somewhere to go.
describe("nextClipRow", () => {
  const patterns = { p1: { lengthRows: 16 }, empty: { lengthRows: 0 } };
  const once = (id: string, startRow: number, repeats: number): Clip => ({ ...clip(id, startRow), loopMode: "once", repeats });

  it("starts an empty track at the beginning", () => {
    expect(nextClipRow([], patterns, 4)).toBe(0);
  });

  it("follows the last clip's passes of its pattern", () => {
    expect(nextClipRow([clip("a", 0), once("b", 32, 3)], patterns, 4)).toBe(32 + 3 * 16);
  });

  it("counts a clip that repeats until the next one for one pass, as sizing the song does", () => {
    expect(nextClipRow([clip("a", 32)], patterns, 4)).toBe(48);
  });

  it("goes by the clip that starts last, whatever order they are stored in", () => {
    expect(nextClipRow([clip("b", 64), clip("a", 0)], patterns, 4)).toBe(80);
  });

  it("rounds up to the snap, so the new clip never starts inside the last one", () => {
    expect(nextClipRow([clip("a", 2)], patterns, 16)).toBe(32);
    expect(nextClipRow([clip("a", 2)], patterns, 0)).toBe(18);
  });

  it("does not land on the last clip's own row where its pattern has no rows", () => {
    expect(nextClipRow([{ ...clip("a", 16), patternId: "empty" }], patterns, 4)).toBe(20);
    expect(nextClipRow([{ ...clip("a", 16), patternId: "gone" }], patterns, 0)).toBe(17);
  });
});
