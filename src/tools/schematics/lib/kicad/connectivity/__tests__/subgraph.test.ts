/** @jest-environment node */
import { itemsByKey, label, parseSheet, pinOf, ROOT, sheetSymbol, symbol, testContext } from "@/tools/schematics/lib/kicad/connectivity/__tests__/schFixture";
import { defaultNetName, driverPriority, Priority, Subgraph } from "@/tools/schematics/lib/kicad/connectivity/subgraph";

const items = itemsByKey(
  parseSheet(
    symbol("r1", "T:R", "R1", [10, 10]) +
      symbol("u1", "T:G", "U1", [30, 10], { unit: 2 }) +
      symbol("u5", "T:DUP", "U5", [50, 10]) +
      symbol("p1", "power:+5V", "#PWR01", [70, 10], { value: "VDD/A" }) +
      symbol("u9", "T:IC", "U9", [90, 10]) +
      symbol("rq", "T:R", "R?", [110, 10]) +
      symbol("hr", "T:R", "#R1", [130, 10]) +
      label("la", "A", [0, 50]) +
      label("lb", "B", [0, 60]) +
      label("gz", "Z", [0, 70], "global_label") +
      label("hh", "H", [0, 80], "hierarchical_label") +
      sheetSymbol("sh", [150, 10], [
        { id: "sp", name: "P", shape: "input", at: [150, 12] },
        { id: "sq", name: "Q", shape: "output", at: [150, 14] },
      ]),
  ),
);
const pin = (key: string) => pinOf(items, key);

function resolved(keys: string[], setup?: (sg: Subgraph) => void) {
  const sg = new Subgraph(testContext(), ROOT);
  for (const key of keys) sg.addItem(items.get(key)!);
  setup?.(sg);
  sg.resolveDrivers();
  return sg;
}

describe("defaultNetName", () => {
  it("names pins by reference and pad, or by unit and pin name when they have one", () => {
    expect(defaultNetName(pin("p:r1/1"), ROOT, false, {})).toBe("Net-(R1-Pad1)");
    expect(defaultNetName(pin("p:u1/3"), ROOT, false, {})).toBe("Net-(U1B-A)");
    expect(defaultNetName(pin("p:u1/3"), ROOT, false, { naming: { separator: 46, firstId: 49 } })).toBe("Net-(U1.2-A)");
  });

  it("adds the pad when the pin is unconnected or its name repeats on the unit", () => {
    expect(defaultNetName(pin("p:r1/2"), ROOT, true, {})).toBe("unconnected-(R1-Pad2)");
    expect(defaultNetName(pin("p:u1/3"), ROOT, true, {})).toBe("unconnected-(U1B-A-Pad3)");
    expect(defaultNetName(pin("p:u5/1"), ROOT, false, {})).toBe("Net-(U5-GND-Pad1)");
    expect(defaultNetName(pin("p:u5/3"), ROOT, false, {})).toBe("Net-(U5-IN)");
  });

  it("names power by the power symbol's value, or a hidden power pin by its name", () => {
    expect(defaultNetName(pin("p:p1/1"), ROOT, false, {})).toBe("VDD{slash}A");
    expect(defaultNetName(pin("p:u9/14"), ROOT, false, {})).toBe("VCC");
  });

  it("uses the symbol uuid for unannotated symbols", () => {
    expect(defaultNetName(pin("p:rq/1"), ROOT, false, {})).toBe("Net-(rq-Pad1)");
  });
});

describe("driverPriority", () => {
  it("ranks global labels over power over local and hierarchical labels over sheet pins and pins", () => {
    const ranks = ["l:gz", "p:p1/1", "l:la", "l:hh", "sp:sp", "p:r1/1", "p:hr/1"].map((k) => driverPriority(items.get(k)));
    expect(ranks).toEqual([Priority.GLOBAL, Priority.POWER_PIN, Priority.LOCAL_LABEL, Priority.HIER_LABEL, Priority.SHEET_PIN, Priority.PIN, Priority.PIN]);
  });
});

describe("Subgraph.resolveDrivers", () => {
  it("lets the lowest local label name a net over pins and drops weak drivers", () => {
    const sg = resolved(["p:r1/1", "l:lb", "l:la"]);
    expect(sg.driverConnection?.name()).toBe("/A");
    expect([sg.strong, sg.local, sg.multipleDrivers]).toEqual([true, true, true]);
    expect(sg.drivers.map((d) => d.key)).toEqual(["l:lb", "l:la"]);
  });

  it("prefers a global label, named without a sheet path", () => {
    const sg = resolved(["l:la", "l:gz", "l:hh"]);
    expect(sg.driverConnection?.name()).toBe("Z");
    expect(sg.local).toBe(false);
  });

  it("ranks local labels above hierarchical labels on the same sheet", () => {
    expect(resolved(["l:hh", "l:la"]).driver?.key).toBe("l:la");
  });

  it("prefers named pins to pad names, and power symbols to hidden power pins", () => {
    const pins = resolved(["p:r1/1", "p:u1/3"]);
    expect(pins.driverConnection?.name()).toBe("Net-(U1B-A)");
    expect(pins.strong).toBe(false);
    expect(resolved(["p:u9/14", "p:p1/1"]).driverConnection?.name()).toBe("VDD{slash}A");
  });

  it("picks an output among sheet pins before the lower name", () => {
    expect(resolved(["sp:sp", "sp:sq"]).driverConnection?.name()).toBe("/Q");
  });

  it("names nets with a no-connect flag as unconnected", () => {
    const sg = resolved(["p:r1/2"], (s) => (s.noConnect = items.get("p:r1/2")));
    expect(sg.driverConnection?.name()).toBe("unconnected-(R1-Pad2)");
  });

  it("never lets pins of symbols outside the netlist drive", () => {
    expect(resolved(["p:hr/1"]).resolveDrivers()).toBe(false);
  });
});

describe("Subgraph.absorb", () => {
  it("takes the other's items and marks it absorbed", () => {
    const [a, b] = [resolved(["l:la"]), resolved(["l:lb", "p:r1/1"])];
    a.absorb(b);
    expect(a.items.map((i) => i.key)).toEqual(["l:la", "l:lb", "p:r1/1"]);
    expect([b.absorbed, b.absorbedBy, b.driverConnection]).toEqual([true, a, undefined]);
    expect(a.resolveDrivers()).toBe(true);
    expect(a.multipleDrivers).toBe(true);
  });
});
