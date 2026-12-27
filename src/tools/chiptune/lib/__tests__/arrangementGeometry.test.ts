import {
  arrangementWidth,
  DEFAULT_ZOOM_INDEX,
  fitZoomIndex,
  stepZoomIndex,
  zoomLabel,
  ZOOM_LEVELS,
  clipRect,
  laneTop,
  MIN_CLIP_WIDTH_PX,
  repeatBoundaries,
  rowToX,
  rulerMarks,
  snapRow,
  xToRow,
  yToTrackIndex,
  type ArrangementScale,
} from "../arrangementGeometry";

const SCALE: ArrangementScale = { pixelsPerRow: 4, laneHeight: 56, rowsPerBar: 16 };

describe("row and pixel conversion", () => {
  it("round-trips a row through pixels", () => {
    expect(rowToX(32, SCALE)).toBe(128);
    expect(xToRow(128, SCALE)).toBe(32);
  });

  it("returns zero rather than infinity at zero zoom", () => {
    expect(xToRow(100, { ...SCALE, pixelsPerRow: 0 })).toBe(0);
  });
});

describe("lanes", () => {
  it("stacks lanes by index", () => {
    expect(laneTop(0, SCALE)).toBe(0);
    expect(laneTop(2, SCALE)).toBe(112);
  });

  it("finds the lane a pointer is over", () => {
    expect(yToTrackIndex(0, 3, SCALE)).toBe(0);
    expect(yToTrackIndex(55, 3, SCALE)).toBe(0);
    expect(yToTrackIndex(56, 3, SCALE)).toBe(1);
  });

  it("reports nothing above the first lane or below the last", () => {
    expect(yToTrackIndex(-1, 3, SCALE)).toBeNull();
    expect(yToTrackIndex(200, 3, SCALE)).toBeNull();
  });
});

describe("snapRow", () => {
  it("snaps to the nearest division", () => {
    expect(snapRow(5, 4)).toBe(4);
    expect(snapRow(6, 4)).toBe(8);
    expect(snapRow(17, 16)).toBe(16);
  });

  it("rounds to a whole row when snapping is off", () => {
    expect(snapRow(5.4, 0)).toBe(5);
    expect(snapRow(5.6, -1)).toBe(6);
  });
});

describe("clipRect", () => {
  it("places a clip across its rows in its lane", () => {
    expect(clipRect(16, 48, 1, SCALE)).toEqual({ left: 64, width: 128, top: 56, height: 56 });
  });

  it("keeps a one-row clip wide enough to hit", () => {
    expect(clipRect(0, 1, 0, { ...SCALE, pixelsPerRow: 1 }).width).toBe(MIN_CLIP_WIDTH_PX);
  });

  it("never inverts when the end is before the start", () => {
    expect(clipRect(20, 4, 0, SCALE).width).toBe(MIN_CLIP_WIDTH_PX);
  });
});

describe("repeatBoundaries", () => {
  it("marks each pattern repeat inside a looping clip", () => {
    expect(repeatBoundaries(0, 64, 16)).toEqual([16, 32, 48]);
  });

  it("leaves the clip's own start alone, since its edge already draws it", () => {
    expect(repeatBoundaries(32, 96, 16)).toEqual([48, 64, 80]);
  });

  it("has nothing to mark inside a single pass", () => {
    expect(repeatBoundaries(0, 16, 16)).toEqual([]);
  });

  it("does not loop forever on a zero-length pattern", () => {
    expect(repeatBoundaries(0, 64, 0)).toEqual([]);
  });

  it("has nothing to mark on a collapsed clip", () => {
    expect(repeatBoundaries(10, 10, 16)).toEqual([]);
  });
});

describe("rulerMarks", () => {
  it("marks every row when there is room, flagging the bar lines", () => {
    const marks = rulerMarks(0, 4, { ...SCALE, pixelsPerRow: 16 });

    expect(marks.map((mark) => mark.row)).toEqual([0, 1, 2, 3, 4]);
    expect(marks[0]).toEqual({ row: 0, bar: 1, isBar: true });
    expect(marks[1].isBar).toBe(false);
  });

  it("thins out as the zoom drops rather than drawing a solid band", () => {
    const zoomedOut = rulerMarks(0, 64, { ...SCALE, pixelsPerRow: 0.25 });
    const spacings = zoomedOut.slice(1).map((mark, index) => mark.row - zoomedOut[index].row);

    expect(new Set(spacings).size).toBe(1);
    expect(spacings[0]).toBeGreaterThanOrEqual(32);
  });

  it("numbers bars from one", () => {
    const marks = rulerMarks(0, 48, { ...SCALE, pixelsPerRow: 16 }).filter((mark) => mark.isBar);
    expect(marks.map((mark) => mark.bar)).toEqual([1, 2, 3, 4]);
  });

  it("starts on a step boundary at or before the visible range", () => {
    const marks = rulerMarks(20, 40, { ...SCALE, pixelsPerRow: 16 });
    expect(marks[0].row).toBeLessThanOrEqual(20);
  });

  it("has nothing to draw for an empty range", () => {
    expect(rulerMarks(10, 10, SCALE)).toEqual([]);
  });
});

describe("arrangementWidth", () => {
  it("leaves a bar of room past the end, so the last clip is not against the edge", () => {
    expect(arrangementWidth(64, SCALE)).toBe(rowToX(80, SCALE));
  });

  it("can be asked for none", () => {
    expect(arrangementWidth(64, SCALE, 0)).toBe(rowToX(64, SCALE));
  });
});

describe("zoom stops", () => {
  it("moves one stop in the direction the stepper asked for", () => {
    // ZOOM_LEVELS[3] is 3 px/row; the shared control would ask for 4 or 2.
    expect(stepZoomIndex(3, 4)).toBe(4);
    expect(stepZoomIndex(3, 2)).toBe(2);
  });

  it("stays put when the request matches the current stop", () => {
    expect(stepZoomIndex(3, ZOOM_LEVELS[3])).toBe(3);
  });

  it("stops at either end", () => {
    expect(stepZoomIndex(0, 0)).toBe(0);
    expect(stepZoomIndex(ZOOM_LEVELS.length - 1, 1000)).toBe(ZOOM_LEVELS.length - 1);
  });

  it("fits the song by choosing the widest stop that still fits", () => {
    // 128 rows in 512 px wants 4 px/row exactly.
    expect(ZOOM_LEVELS[fitZoomIndex(128, 512)]).toBe(4);
    // 128 rows in 600 px wants 4.68; 6 would overflow, so 4 stands.
    expect(ZOOM_LEVELS[fitZoomIndex(128, 600)]).toBe(4);
  });

  it("falls back to the default rather than dividing by zero", () => {
    expect(fitZoomIndex(0, 500)).toBe(DEFAULT_ZOOM_INDEX);
    expect(fitZoomIndex(100, 0)).toBe(DEFAULT_ZOOM_INDEX);
  });
});

// The status bar showed the zoom as pixels to a row: "3", which is the size the editor opens at.
describe("zoomLabel", () => {
  it("is how many times the size the editor opens at", () => {
    expect(zoomLabel(DEFAULT_ZOOM_INDEX)).toBe("×1");
    expect(zoomLabel(DEFAULT_ZOOM_INDEX + 2)).toBe("×2");
    expect(zoomLabel(ZOOM_LEVELS.length - 1)).toBe("×8");
  });

  it("is to two places where it is not whole, and no longer than it needs", () => {
    expect(ZOOM_LEVELS.map((_, index) => zoomLabel(index))).toEqual(["×0.33", "×0.5", "×0.67", "×1", "×1.33", "×2", "×2.67", "×4", "×5.33", "×8"]);
  });
});
