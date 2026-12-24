/** @jest-environment node */
import { compactJson, roundNumber, stableJson } from "@/tools/schematics/lib/kicad/bundle/stableJson";

describe("roundNumber", () => {
  it("rounds to the given decimals without leaving -0", () => {
    expect(roundNumber(1.23456789, 4)).toBe(1.2346);
    expect(roundNumber(0.1 + 0.2, 6)).toBe(0.3);
    expect(Object.is(roundNumber(-0.00001, 4), 0)).toBe(true);
  });

  it("refuses values JSON cannot hold", () => {
    expect(() => roundNumber(Number.NaN, 4)).toThrow();
  });
});

describe("stableJson", () => {
  const doc = {
    formatVersion: 1,
    name: "demo",
    at: [1.00004, -0.00002],
    empty: [],
    wires: [{ start: [0, 0], end: [10.123456, 0] }, { start: [1, 2], end: [3, 4] }],
    symbols: { "Device:R": { pins: 2 }, "Device:C": { pins: 2 } },
    skipped: undefined,
  };

  it("puts each top-level key on a line and each record of lists and maps on its own line", () => {
    expect(stableJson(doc, 4)).toBe(
      [
        "{",
        '  "formatVersion": 1,',
        '  "name": "demo",',
        '  "at": [1,0],',
        '  "empty": [],',
        '  "wires": [',
        '    {"start":[0,0],"end":[10.1235,0]},',
        '    {"start":[1,2],"end":[3,4]}',
        "  ],",
        '  "symbols": {',
        '    "Device:R": {"pins":2},',
        '    "Device:C": {"pins":2}',
        "  }",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("reads back as the same data, rounded", () => {
    expect(JSON.parse(stableJson(doc, 6))).toEqual(JSON.parse(compactJson(doc, 6)));
  });
});
