/** @jest-environment node */
import { parseLibSymbol } from "@/tools/schematics/lib/kicad/schematic/parseLibSymbols";
import type { PlacedSymbol } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { applyMatrix, invertMatrix, pinsForUnit, placePins, symbolMatrix, transformOrientation } from "@/tools/schematics/lib/kicad/schematic/symbolTransform";
import { parseSexpr } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

/**
 * Reference behaviour from KiCad's parser for a library point (px, py) given in the
 * file's Y-up frame: rotate, then mirror in sheet space (connection-graph research).
 */
function kicadReference(px: number, py: number, rotation: 0 | 90 | 180 | 270, mirror?: "x" | "y"): [number, number] {
  let p: [number, number] =
    rotation === 0 ? [px, -py] : rotation === 90 ? [-py, -px] : rotation === 180 ? [-px, py] : [py, px];
  if (mirror === "x") p = [p[0], -p[1]];
  if (mirror === "y") p = [-p[0], p[1]];
  return [p[0] + 0, p[1] + 0];
}

const placed = (rotation: PlacedSymbol["rotation"], mirror?: "x" | "y"): PlacedSymbol => ({
  uuid: "s",
  libId: "Device:R",
  libKey: "Device:R",
  at: [100, 50],
  rotation,
  ...(mirror ? { mirror } : {}),
  unit: 1,
  bodyStyle: 1,
  inBom: true,
  onBoard: true,
  dnp: false,
  excludeFromSim: false,
  fields: [],
  pins: [],
  instances: [],
});

describe("symbolMatrix", () => {
  const cases: [PlacedSymbol["rotation"], "x" | "y" | undefined][] = [
    [0, undefined],
    [90, undefined],
    [180, undefined],
    [270, undefined],
    [0, "x"],
    [90, "x"],
    [270, "x"],
    [0, "y"],
    [180, "y"],
  ];

  it.each(cases)("matches KiCad for rotation %s mirror %s", (rotation, mirror) => {
    const m = symbolMatrix(rotation, mirror);
    for (const [px, py] of [
      [3, 1],
      [-2.54, 7.62],
      [0, -3.81],
    ] as const) {
      expect(applyMatrix(m, [px, -py])).toEqual(kicadReference(px, py, rotation, mirror));
    }
  });

  it("composes (at … 90)(mirror x) into [[0,1],[1,0]] like SetOrientation", () => {
    expect(symbolMatrix(90, "x")).toEqual([0, 1, 1, 0]);
  });

  it("inverts by transposition", () => {
    for (const rotation of [0, 90, 180, 270] as const) {
      const m = symbolMatrix(rotation, "x");
      expect(applyMatrix(invertMatrix(m), applyMatrix(m, [2, 5]))).toEqual([2, 5]);
    }
  });
});

describe("pin placement", () => {
  // Device:R with pin 1 above the body (connection at y=+3.81, pointing down into the body).
  const resistor = parseLibSymbol(
    parseSexpr(`(symbol "Device:R"
      (symbol "R_1_1"
        (pin passive line (at 0 3.81 270) (length 1.27) (name "~") (number "1"))
        (pin passive line (at 0 -3.81 90) (length 1.27) (name "~") (number "2"))))`),
  );

  it("rotates connection points and orientations", () => {
    const [p1, p2] = placePins(placed(90), resistor, 1);
    expect(p1!.at).toEqual([96.19, 50]);
    expect(p1!.orientation).toBe("right");
    expect(p1!.root).toEqual([97.46, 50]);
    expect(p2!.at).toEqual([103.81, 50]);
    expect(p2!.orientation).toBe("left");
  });

  it("maps orientation vectors through the matrix", () => {
    expect(transformOrientation(symbolMatrix(0), "down")).toBe("down");
    expect(transformOrientation(symbolMatrix(180), "right")).toBe("left");
    expect(transformOrientation(symbolMatrix(0, "y"), "right")).toBe("left");
    expect(transformOrientation(symbolMatrix(0, "x"), "up")).toBe("down");
  });

  it("keeps only the pins of the placed unit, shared unit 0, and the chosen body style", () => {
    const gate = parseLibSymbol(
      parseSexpr(`(symbol "74xx:74LS00"
        (symbol "74LS00_1_1" (pin input line (at 0 0 0) (length 1) (name "~") (number "1")))
        (symbol "74LS00_1_2" (pin input inverted (at 0 0 0) (length 1) (name "~") (number "1")))
        (symbol "74LS00_2_1" (pin input line (at 0 0 0) (length 1) (name "~") (number "4")))
        (symbol "74LS00_5_0" (pin power_in line (at 0 0 0) (length 1) (name "VCC") (number "14")))
        (symbol "74LS00_0_1" (pin passive line (at 0 0 0) (length 1) (name "X") (number "99"))))`),
    );
    const numbers = (unit: number, body: number) => pinsForUnit(gate, unit, body).map((p) => `${p.number}/${p.shape}`);
    expect(numbers(1, 1)).toEqual(["1/line", "99/line"]);
    expect(numbers(1, 2)).toEqual(["1/inverted"]);
    expect(numbers(5, 2)).toEqual(["14/line"]);
  });
});
