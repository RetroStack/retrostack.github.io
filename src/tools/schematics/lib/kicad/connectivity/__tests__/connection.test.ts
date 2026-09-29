/** @jest-environment node */
import { itemsByKey, label, parseSheet, ROOT } from "@/tools/schematics/lib/kicad/connectivity/__tests__/schFixture";
import { Connection } from "@/tools/schematics/lib/kicad/connectivity/connection";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

const SUB: SheetInstance = { path: "/root/s", humanPath: "/Sub/", name: "Sub", file: "s.kicad_sch", page: "2", depth: 1, parentPath: "/root", sheetUuid: "s" };
const items = itemsByKey(parseSheet(label("ll", "L", [0, 0]) + label("gl", "G", [0, 10], "global_label")));
const local = items.get("l:ll")!;
const global = items.get("l:gl")!;

function driven(text: string, driver = local, sheet = SUB, aliases = new Map<string, string[]>()) {
  const connection = new Connection(driver, sheet, aliases);
  connection.configureFromLabel(text);
  connection.setDriver(driver);
  return connection;
}

describe("Connection", () => {
  it("names local nets with the sheet path and global ones without", () => {
    expect(driven("CLK").name()).toBe("/Sub/CLK");
    expect(driven("CLK").name(true)).toBe("CLK");
    expect(driven("CLK", global).name()).toBe("CLK");
    expect(new Connection(undefined, SUB, new Map()).name()).toBe("<NO NET>");
  });

  it("turns vector labels into indexed members that share the bus driver", () => {
    const bus = driven("D[0..2]");
    expect(bus.type).toBe("bus");
    expect(bus.members.map((m) => [m.name(), m.vectorIndex, m.type])).toEqual([
      ["/Sub/D0", 0, "net"],
      ["/Sub/D1", 1, "net"],
      ["/Sub/D2", 2, "net"],
    ]);
  });

  it("prefixes named group members and expands aliases", () => {
    const group = driven("CTRL{RD WR}");
    expect(group.type).toBe("busGroup");
    expect(group.members.map((m) => [m.name(true), m.localName, m.fullLocalName()])).toEqual([
      ["CTRL.RD", "RD", "CTRL.RD"],
      ["CTRL.WR", "WR", "CTRL.WR"],
    ]);
    expect(driven("{MEM}", local, SUB, new Map([["MEM", ["A0", "A/1"]]])).members.map((m) => m.name(true))).toEqual(["A0", "A{slash}1"]);
  });

  it("clones names but keeps its own local name and vector index", () => {
    const target = driven("ADDR[0..1]", local, ROOT);
    const source = driven("A[0..1]", global);
    target.clone(source);
    expect(target.name()).toBe("A[0..1]");
    expect(target.localName).toBe("ADDR[0..1]");
    expect(target.sheet).toBe(SUB);
    expect(target.members.map((m) => [m.name(), m.localName, m.vectorIndex])).toEqual([
      ["A0", "ADDR0", 0],
      ["A1", "ADDR1", 1],
    ]);
  });

  it("shares the source's members when it has none of its own", () => {
    const source = driven("D[0..1]");
    const empty = new Connection(local, ROOT, new Map());
    empty.clone(source);
    expect(empty.members[0]).toBe(source.members[0]);
  });

  it("knows which buses contain a net", () => {
    expect(driven("D1").isSubsetOf(driven("D[0..3]"))).toBe(true);
    expect(driven("D9").isSubsetOf(driven("D[0..3]"))).toBe(false);
    expect(driven("D1").isSubsetOf(driven("D1"))).toBe(false);
  });
});
