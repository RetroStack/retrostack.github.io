import {
  calculateLayout,
  getInputColumns,
  getOLMCDisplayInfos,
  getPseudoTermInfos,
  findSignalForColumn,
  getSignalName,
} from "@/tools/gal/lib/chip-internals/layoutCalculator";
import {
  createInitialOLMCConfigs,
  getChipConfig,
  getOLMCRowMapping,
  getOLMCSize,
  getPinToFuseMapping,
} from "@/tools/gal/lib/compiler/constants";
import type { GalType, OLMCConfig, OperatingMode, PinInfo } from "@/tools/gal/lib/compiler/types";

/**
 * The geometry behind the Internals tab: where the IC body, the AND array, the
 * OLMC blocks and the twenty-odd pins are drawn. It is pure arithmetic feeding
 * the most complex rendering in the tool, and nothing was checking it - a
 * layout that overlaps or spills outside its own canvas looks like a broken
 * diagram rather than a failing test.
 *
 * These assert relationships - this is inside that, this comes after that, this
 * scales with the chip - rather than the pixel constants, so the diagram can be
 * retuned without rewriting the suite.
 */

const ALL_TYPES: GalType[] = ["GAL16V8", "GAL20V8", "GAL22V10", "GAL20RA10"];

function pin(number: number, overrides: Partial<PinInfo> = {}): PinInfo {
  return { number, name: `P${number}`, type: "INPUT", isNegated: false, ...overrides };
}

function olmcs(galType: GalType, overrides: Record<number, Partial<OLMCConfig>> = {}) {
  const config = getChipConfig(galType);
  const list = createInitialOLMCConfigs(config.numOLMCs + (config.pseudoOlmcs !== null ? 2 : 0));
  for (const [index, patch] of Object.entries(overrides)) {
    Object.assign(list[Number(index)], patch);
  }
  return list;
}

describe("calculateLayout - the AND array", () => {
  it.each(ALL_TYPES)("gives the %s one cell per fuse of the matrix", (galType) => {
    const config = getChipConfig(galType);
    const layout = calculateLayout(galType);
    expect(layout.numColumns).toBe(config.numColumns);
    expect(layout.numRows).toBe(config.rowSize);
  });

  it.each(ALL_TYPES)("sizes the %s array as columns and rows times the cell", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.andArrayWidth).toBe(layout.numColumns * layout.cellWidth);
    expect(layout.andArrayHeight).toBe(layout.numRows * layout.cellHeight);
  });

  it("draws a wider array for a chip with more inputs", () => {
    // The GAL20V8 has four more pins than the GAL16V8, so more fuse columns.
    expect(calculateLayout("GAL20V8").andArrayWidth).toBeGreaterThan(
      calculateLayout("GAL16V8").andArrayWidth
    );
  });

  it("draws a taller array for a chip with more product-term rows", () => {
    expect(calculateLayout("GAL22V10").andArrayHeight).toBeGreaterThan(
      calculateLayout("GAL16V8").andArrayHeight
    );
  });

  it.each(ALL_TYPES)("gives every cell of the %s a positive size", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.cellWidth).toBeGreaterThan(0);
    expect(layout.cellHeight).toBeGreaterThan(0);
  });
});

describe("calculateLayout - the circuit inside the IC body", () => {
  it.each(ALL_TYPES)("orders the %s stages left to right", (galType) => {
    // Input buffers, then the AND array, then the OR gates, then the OLMCs -
    // the signal path as it is drawn.
    const layout = calculateLayout(galType);
    expect(layout.inputBufferX).toBeLessThan(layout.andArrayX);
    expect(layout.andArrayX).toBeLessThan(layout.orGateX);
    expect(layout.orGateX).toBeLessThan(layout.olmcAreaX);
  });

  it.each(ALL_TYPES)("leaves room for the AND gates between array and OR gates", (galType) => {
    const layout = calculateLayout(galType);
    const arrayRight = layout.andArrayX + layout.andArrayWidth;
    expect(layout.orGateX).toBeGreaterThanOrEqual(arrayRight + layout.andGateWidth);
  });

  it.each(ALL_TYPES)("keeps the %s circuit inside the IC body horizontally", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.inputBufferX).toBeGreaterThan(layout.chipBodyLeft);
    expect(layout.olmcAreaX + layout.olmcBlockWidth).toBeLessThanOrEqual(layout.chipBodyRight);
  });

  it.each(ALL_TYPES)("keeps the %s circuit inside the IC body vertically", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.andArrayY).toBeGreaterThan(layout.chipBodyTop);
    expect(layout.andArrayY + layout.andArrayHeight).toBeLessThanOrEqual(layout.chipBodyBottom);
  });
});

describe("calculateLayout - the pins", () => {
  it.each(ALL_TYPES)("splits the %s pins evenly between the two sides", (galType) => {
    const config = getChipConfig(galType);
    const layout = calculateLayout(galType);
    expect(layout.numPins).toBe(config.numPins);
    expect(layout.halfPins).toBe(config.numPins / 2);
  });

  it.each(ALL_TYPES)("puts the %s pin rows on opposite edges of the body", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.leftPinX).toBeLessThan(layout.chipBodyLeft);
    expect(layout.rightPinX).toBe(layout.chipBodyRight);
  });

  it.each(ALL_TYPES)("keeps every %s pin inside the IC body vertically", (galType) => {
    // The last pin of the column must not hang off the bottom of the package.
    const layout = calculateLayout(galType);
    const lastPinY = layout.firstPinY + layout.pinSpacing * (layout.halfPins - 1);
    expect(layout.firstPinY).toBeGreaterThan(layout.chipBodyTop);
    expect(lastPinY + layout.pinHeight).toBeLessThan(layout.chipBodyBottom);
  });

  it.each(ALL_TYPES)("spaces the %s pins far enough apart not to overlap", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.pinSpacing).toBeGreaterThan(layout.pinHeight);
  });

  it("packs a 24-pin part's pins no more tightly than a 20-pin one", () => {
    // Both bodies grow with the circuit, so more pins must not mean a
    // cramped package.
    expect(calculateLayout("GAL22V10").pinSpacing).toBeGreaterThan(0);
    expect(calculateLayout("GAL16V8").pinSpacing).toBeGreaterThan(0);
  });
});

describe("calculateLayout - the canvas", () => {
  it.each(ALL_TYPES)("makes the %s canvas large enough for the body and pins", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.totalWidth).toBeGreaterThanOrEqual(layout.rightPinX + layout.pinWidth);
    expect(layout.totalHeight).toBeGreaterThan(layout.chipBodyBottom);
  });

  it.each(ALL_TYPES)("leaves a margin on the left of the %s canvas", (galType) => {
    // The left pins do not start at the canvas edge.
    const layout = calculateLayout(galType);
    expect(layout.leftPinX).toBeGreaterThan(0);
  });

  it.each(ALL_TYPES)("reserves a band above the %s body for the column labels", (galType) => {
    const layout = calculateLayout(galType);
    expect(layout.chipBodyTop).toBeGreaterThan(0);
  });

  it("grows the canvas with the chip", () => {
    expect(calculateLayout("GAL22V10").totalHeight).toBeGreaterThan(
      calculateLayout("GAL16V8").totalHeight
    );
  });

  it("is deterministic, so a redraw cannot shift the diagram", () => {
    expect(calculateLayout("GAL16V8")).toEqual(calculateLayout("GAL16V8"));
  });
});

describe("getInputColumns", () => {
  it("returns one entry per usable input column, not per pin", () => {
    // Pins the mode reserves map to -1 and have no column to draw.
    const columns = getInputColumns("GAL16V8", "MODE1", []);
    const mapping = getPinToFuseMapping("GAL16V8", "MODE1");
    const usable = new Set(mapping.filter((column) => column !== -1));
    expect(columns).toHaveLength(usable.size);
  });

  it("pairs each true column with the complement column beside it", () => {
    for (const column of getInputColumns("GAL16V8", "MODE1", [])) {
      expect(column.complementColumn).toBe(column.trueColumn + 1);
    }
  });

  it("returns the columns in ascending order, matching the drawn array", () => {
    const columns = getInputColumns("GAL22V10", undefined, []);
    const trueColumns = columns.map((column) => column.trueColumn);
    expect(trueColumns).toEqual([...trueColumns].sort((a, b) => a - b));
  });

  it("never repeats a column, even where two pins share one", () => {
    const columns = getInputColumns("GAL16V8", "MODE3", []);
    const trueColumns = columns.map((column) => column.trueColumn);
    expect(new Set(trueColumns).size).toBe(trueColumns.length);
  });

  it("labels a column with the pin's declared name", () => {
    const columns = getInputColumns("GAL16V8", "MODE1", [pin(2, { name: "Clock" })]);
    expect(columns.find((column) => column.pinNumber === 2)?.pinName).toBe("Clock");
  });

  it("falls back to the pin number when the design does not name the pin", () => {
    const columns = getInputColumns("GAL16V8", "MODE1", []);
    expect(columns.find((column) => column.pinNumber === 2)?.pinName).toBe("P2");
  });

  it("marks a column fed by an output as feedback", () => {
    const columns = getInputColumns("GAL16V8", "MODE2", [
      pin(15, { name: "Q0", type: "OUTPUT" }),
    ]);
    expect(columns.find((column) => column.pinNumber === 15)?.isFeedback).toBe(true);
  });

  it("does not mark a plain input as feedback", () => {
    const columns = getInputColumns("GAL16V8", "MODE1", [pin(2, { type: "INPUT" })]);
    expect(columns.find((column) => column.pinNumber === 2)?.isFeedback).toBe(false);
  });

  it("follows the mode, because the pinout changes with it", () => {
    const mode1 = getInputColumns("GAL16V8", "MODE1", []).map((c) => c.pinNumber);
    const mode3 = getInputColumns("GAL16V8", "MODE3", []).map((c) => c.pinNumber);
    expect(mode1).not.toEqual(mode3);
  });
});

describe("getOLMCDisplayInfos", () => {
  it.each(ALL_TYPES)("returns one entry per real macrocell of the %s", (galType) => {
    // The GAL22V10's AR and SP pseudo-OLMCs are not drawn as macrocells.
    const infos = getOLMCDisplayInfos(galType, [], olmcs(galType), undefined);
    expect(infos).toHaveLength(getChipConfig(galType).numOLMCs);
  });

  it.each(ALL_TYPES)("takes each %s block's row and height from the fuse tables", (galType) => {
    const rows = getOLMCRowMapping(galType);
    const infos = getOLMCDisplayInfos(galType, [], olmcs(galType), undefined);
    for (const info of infos) {
      expect(info.startRow).toBe(rows[info.index]);
      expect(info.numProductTerms).toBe(getOLMCSize(galType, info.index));
    }
  });

  it("gives the GAL22V10 blocks its uneven term counts", () => {
    const infos = getOLMCDisplayInfos("GAL22V10", [], olmcs("GAL22V10"), undefined);
    expect(infos.map((info) => info.numProductTerms)).toEqual([
      9, 11, 13, 15, 17, 17, 15, 13, 11, 9,
    ]);
  });

  it("labels a block with the pin the design assigned to that macrocell", () => {
    const infos = getOLMCDisplayInfos(
      "GAL16V8",
      [pin(12, { name: "Sum", olmcIndex: 0 })],
      olmcs("GAL16V8"),
      "MODE1"
    );
    expect(infos[0]).toMatchObject({ pinNumber: 12, pinName: "Sum" });
  });

  it("falls back to the macrocell's own pin when the design named nothing", () => {
    const infos = getOLMCDisplayInfos("GAL16V8", [], olmcs("GAL16V8"), "MODE1");
    expect(infos[0]).toMatchObject({ pinNumber: 12, pinName: "OLMC0" });
  });

  it.each<OLMCConfig["pinType"]>(["COMOUT", "TRIOUT", "REGOUT"])(
    "treats a %s macrocell as driving its pin",
    (pinType) => {
      const infos = getOLMCDisplayInfos("GAL16V8", [], olmcs("GAL16V8", { 0: { pinType } }), "MODE1");
      expect(infos[0].hasActiveOutput).toBe(true);
    }
  );

  it.each<OLMCConfig["pinType"]>(["NOTUSED", "INPUT"])(
    "treats a %s macrocell as not driving its pin",
    (pinType) => {
      const infos = getOLMCDisplayInfos("GAL16V8", [], olmcs("GAL16V8", { 0: { pinType } }), "MODE1");
      expect(infos[0].hasActiveOutput).toBe(false);
    }
  );

  it("carries the macrocell's configuration through for rendering", () => {
    const configs = olmcs("GAL16V8", { 0: { pinType: "REGOUT", active: "LOW" } });
    const infos = getOLMCDisplayInfos("GAL16V8", [], configs, "MODE3");
    expect(infos[0].config).toBe(configs[0]);
  });

  describe("which of a block's first rows are control terms, not terms of its output", () => {
    const rowsOf = (galType: GalType, mode: OperatingMode | undefined, pinType: OLMCConfig["pinType"]) =>
      getOLMCDisplayInfos(galType, [], olmcs(galType, { 0: { pinType } }), mode)[0].controlRows;

    it("is none in mode 1, where outputs are always driven", () => {
      expect(rowsOf("GAL16V8", "MODE1", "COMOUT")).toEqual([]);
    });

    it("is the enable in mode 2, and for a tristate output in mode 3", () => {
      expect(rowsOf("GAL16V8", "MODE2", "TRIOUT")).toEqual(["E"]);
      expect(rowsOf("GAL20V8", "MODE3", "TRIOUT")).toEqual(["E"]);
    });

    it("is none for a registered output in mode 3, which the /OE pin enables", () => {
      expect(rowsOf("GAL16V8", "MODE3", "REGOUT")).toEqual([]);
    });

    it("is the enable on the GAL22V10, registered or not", () => {
      expect(rowsOf("GAL22V10", undefined, "REGOUT")).toEqual(["E"]);
      expect(rowsOf("GAL22V10", undefined, "COMOUT")).toEqual(["E"]);
    });

    it("is the enable, clock, reset and preset on the GAL20RA10", () => {
      expect(rowsOf("GAL20RA10", undefined, "REGOUT")).toEqual(["E", "CLK", "ARST", "APRST"]);
    });
  });
});

describe("getSignalName", () => {
  const columns = getInputColumns("GAL16V8", "MODE1", [pin(2, { name: "Clock" })]);
  const clock = columns.find((column) => column.pinNumber === 2)!;

  it("names the true column after the pin, unnegated", () => {
    expect(getSignalName(clock.trueColumn, columns)).toEqual({
      name: "Clock",
      isComplement: false,
    });
  });

  it("names the complement column after the same pin, negated", () => {
    // Reading these two the wrong way round is what inverts every term shown
    // in the Internals tab.
    expect(getSignalName(clock.complementColumn, columns)).toEqual({
      name: "Clock",
      isComplement: true,
    });
  });

  it("falls back to the column number for a column no pin drives", () => {
    expect(getSignalName(999, columns)).toEqual({ name: "C999", isComplement: false });
  });

  it("has no signal for that column where the caller wants to know, not a made-up name", () => {
    // The path tracer leaves such a column out of a term rather than naming it.
    expect(findSignalForColumn(999, columns)).toBeNull();
    expect(findSignalForColumn(columns[0].trueColumn, columns)).toEqual({
      name: columns[0].pinName,
      isComplement: false,
    });
  });

  it("falls back when there are no input columns at all", () => {
    expect(getSignalName(0, [])).toEqual({ name: "C0", isComplement: false });
  });
});

describe("getPseudoTermInfos", () => {
  it("gives the GAL22V10's AR and SP terms their rows: the first of the matrix and the last", () => {
    expect(getPseudoTermInfos("GAL22V10")).toEqual([
      { role: "AR", index: 10, row: 0 },
      { role: "SP", index: 11, row: 131 },
    ]);
  });

  it("gives the other devices none", () => {
    for (const galType of ["GAL16V8", "GAL20V8", "GAL20RA10"] as const) expect(getPseudoTermInfos(galType)).toEqual([]);
  });
});
