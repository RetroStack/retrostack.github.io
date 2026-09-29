/** @jest-environment node */
import { parseLibSymbol, parseLibSymbols, parseUnitName } from "@/tools/schematics/lib/kicad/schematic/parseLibSymbols";
import { parseSexpr } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

// Verbatim (reflowed) from the TRS-80 Power sheet.
const POWER_5V = `(symbol "power:+5V" (power) (pin_names (offset 0)) (exclude_from_sim no) (in_bom yes) (on_board yes)
  (property "Reference" "#PWR" (at 0 -3.81 0) (effects (font (size 1.27 1.27)) (hide yes)))
  (property "Value" "+5V" (at 0 3.556 0) (effects (font (size 1.27 1.27))))
  (property "Description" "Power symbol creates a global label with name \\"+5V\\"" (at 0 0 0) (effects (font (size 1.27 1.27)) (hide yes)))
  (symbol "+5V_0_1"
    (polyline (pts (xy -0.762 1.27) (xy 0 2.54)) (stroke (width 0) (type default)) (fill (type none)))
    (polyline (pts (xy 0 0) (xy 0 2.54)) (stroke (width 0) (type default)) (fill (type none))))
  (symbol "+5V_1_1"
    (pin power_in line (at 0 0 90) (length 0) hide
      (name "+5V" (effects (font (size 1.27 1.27))))
      (number "1" (effects (font (size 1.27 1.27)))))))`;

// Unit 1 of the De Morgan (body style 2) 74LS32 from the TRS-80 CPU sheet, plus the shared power unit.
const LS32 = `(symbol "74xx:74LS32" (pin_names (offset 1.016)) (exclude_from_sim no) (in_bom yes) (on_board yes)
  (property "Reference" "U" (at 0 1.27 0) (effects (font (size 1.27 1.27))))
  (symbol "74LS32_1_2"
    (arc (start 0 -3.81) (mid 3.7934 0) (end 0 3.81) (stroke (width 0.254) (type default)) (fill (type background)))
    (polyline (pts (xy 0 3.81) (xy -3.81 3.81) (xy -3.81 -3.81) (xy 0 -3.81)) (stroke (width 0.254) (type default)) (fill (type background)))
    (pin input inverted (at -7.62 2.54 0) (length 3.81) (name "~" (effects (font (size 1.27 1.27)))) (number "1" (effects (font (size 1.27 1.27)))))
    (pin output inverted (at 7.62 0 180) (length 3.81) (name "~" (effects (font (size 1.27 1.27)))) (number "3" (effects (font (size 1.27 1.27))))))
  (symbol "74LS32_5_0"
    (pin power_in line (at 0 12.7 270) (length 5.08) (name "VCC" (effects (font (size 1.27 1.27)))) (number "14" (effects (font (size 1.27 1.27)))))
    (pin power_in line (at 0 -12.7 90) (length 5.08) (name "GND" (effects (font (size 1.27 1.27)))) (number "7" (effects (font (size 1.27 1.27)))))))`;

describe("parseUnitName", () => {
  it("takes the last two numbers, whatever the symbol name contains", () => {
    expect(parseUnitName("74LS32_1_2")).toEqual({ unit: 1, bodyStyle: 2 });
    expect(parseUnitName("LM723C_1_0_1")).toEqual({ unit: 0, bodyStyle: 1 });
    expect(parseUnitName("R_Small_US_1_1")).toEqual({ unit: 1, bodyStyle: 1 });
    expect(parseUnitName("NoScope")).toBeUndefined();
  });
});

describe("parseLibSymbol", () => {
  it("reads a power symbol with its hidden power_in pin", () => {
    const symbol = parseLibSymbol(parseSexpr(POWER_5V));
    expect(symbol.id).toBe("power:+5V");
    expect(symbol.power).toBe(true);
    expect(symbol.pinNameOffset).toBe(0);
    expect(symbol.properties.Value).toBe("+5V");
    expect(symbol.properties.Description).toBe('Power symbol creates a global label with name "+5V"');
    expect(symbol.pins).toEqual([
      {
        unit: 1,
        bodyStyle: 1,
        type: "power_in",
        shape: "line",
        at: [0, 0],
        orientation: "up",
        length: 0,
        name: "+5V",
        number: "1",
        nameSize: 1.27,
        numberSize: 1.27,
        hidden: true,
      },
    ]);
  });

  it("flips library Y so the arrow of +5V points up on the sheet (negative y)", () => {
    const symbol = parseLibSymbol(parseSexpr(POWER_5V));
    const stem = symbol.shapes[1]!;
    expect(stem.kind).toBe("polyline");
    if (stem.kind === "polyline") expect(stem.points).toEqual([[0, 0], [0, -2.54]]);
    expect(symbol.shapes.every((shape) => shape.unit === 0 && shape.bodyStyle === 1)).toBe(true);
  });

  it("scopes items to unit and body style and detects De Morgan symbols", () => {
    const symbol = parseLibSymbol(parseSexpr(LS32));
    expect(symbol.unitCount).toBe(5);
    expect(symbol.hasAlternateBodyStyle).toBe(true);
    expect(symbol.shapes.map((s) => [s.kind, s.unit, s.bodyStyle])).toEqual([
      ["arc", 1, 2],
      ["polyline", 1, 2],
    ]);
    const power = symbol.pins.filter((p) => p.unit === 5);
    expect(power.map((p) => [p.number, p.bodyStyle, p.orientation, p.at])).toEqual([
      ["14", 0, "down", [0, -12.7]],
      ["7", 0, "up", [0, 12.7]],
    ]);
  });

  it("maps '~' pin names to empty and keeps shapes and fills", () => {
    const symbol = parseLibSymbol(parseSexpr(LS32));
    const [in1, out3] = symbol.pins;
    expect(in1).toMatchObject({ name: "", number: "1", shape: "inverted", orientation: "right", at: [-7.62, -2.54] });
    expect(out3).toMatchObject({ type: "output", orientation: "left" });
    const arc = symbol.shapes[0]!;
    expect(arc.fill.type).toBe("background");
    expect(arc.stroke.width).toBe(0.254);
    if (arc.kind === "arc") expect(arc.mid).toEqual([3.7934, 0]);
  });

  it("reads KiCad 8 bare `hide` and KiCad 9 `(hide yes)` on pin_names / pin_numbers", () => {
    const k8 = parseLibSymbol(parseSexpr('(symbol "a:b" (pin_numbers hide) (pin_names (offset 0) hide))'));
    const k9 = parseLibSymbol(parseSexpr('(symbol "a:b" (pin_numbers (hide yes)) (pin_names (offset 0) (hide yes)))'));
    const defaults = parseLibSymbol(parseSexpr('(symbol "a:b")'));
    expect([k8.hidePinNumbers, k8.hidePinNames, k9.hidePinNumbers, k9.hidePinNames]).toEqual([true, true, true, true]);
    expect([defaults.hidePinNumbers, defaults.hidePinNames, defaults.pinNameOffset]).toEqual([false, false, 0.508]);
  });

  it("reads library text angles in tenths of a degree and skips private items", () => {
    const symbol = parseLibSymbol(
      parseSexpr('(symbol "a:b" (symbol "b_1_1" (text "RAM" (at 1 2 900) (effects (font (size 1 1)))) (polyline private (pts (xy 0 0) (xy 1 1)))))'),
    );
    expect(symbol.texts).toHaveLength(1);
    expect(symbol.texts[0]).toMatchObject({ text: "RAM", at: [1, -2], angle: 90, unit: 1, bodyStyle: 1 });
    expect(symbol.shapes).toHaveLength(0);
  });

  it("reads pin alternates and maps the legacy 'unconnected' type", () => {
    const symbol = parseLibSymbol(
      parseSexpr('(symbol "a:b" (symbol "b_1_1" (pin unconnected line (at 0 0 0) (length 2.54) (name "NC") (number "8") (alternate "SDA" bidirectional line))))'),
    );
    expect(symbol.pins[0]).toMatchObject({ type: "no_connect", alternates: [{ name: "SDA", type: "bidirectional", shape: "line" }] });
  });
});

describe("parseLibSymbols", () => {
  it("indexes symbols by their cache name", () => {
    const lib = parseLibSymbols(parseSexpr(`(lib_symbols ${POWER_5V} ${LS32})`));
    expect(Object.keys(lib)).toEqual(["power:+5V", "74xx:74LS32"]);
  });
});
