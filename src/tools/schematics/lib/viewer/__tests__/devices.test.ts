/** @jest-environment node */
import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import { buildDeviceIndex, pinPlacement, symbolNet, type DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { loadMini, miniSheetWithFlags } from "@/tools/schematics/testing/miniProject";
import { NETLIST } from "@/tools/schematics/lib/viewer/__tests__/navigationFixture";

let loaded: LoadedProject;
let index: DeviceIndex;
const path = (human: string) => loaded.project.instances.find((i) => i.humanPath === human)!.path;

beforeAll(async () => {
  loaded = await loadMini();
  index = buildDeviceIndex(loaded);
});

describe("buildDeviceIndex", () => {
  it("lists each device with its units on every sheet, power symbols left out", () => {
    const u1 = index.byRef.get("U1")!;
    expect(u1.value).toBe("NAND");
    expect(u1.units.map((unit) => [unit.sheet, unit.unit])).toEqual([
      [path("/"), 1],
      [path("/"), 3],
      [path("/ChanA/"), 2],
    ]);
    expect([...index.byRef.keys()].some((ref) => ref.startsWith("#"))).toBe(false);
  });

  /*
   * A placed symbol says whether it is fitted, listed in the bill of materials and on the
   * board. The flags were read and drawn, and nothing listed them.
   */
  it("keeps what a part's symbols say of it: not fitted, not in the bill of materials, not on the board", async () => {
    // Every symbol of the fixture is fitted, listed and on the board.
    expect([...index.byRef.values()].every((device) => !device.dnp && device.inBom && device.onBoard)).toBe(true);

    const flagged = buildDeviceIndex(await loadMini({ "mini.kicad_sch": miniSheetWithFlags("076", { dnp: "yes", in_bom: "no" }) }));
    expect(flagged.byRef.get("R2")).toMatchObject({ dnp: true, inBom: false, onBoard: true });
    expect(flagged.byRef.get("U1")).toMatchObject({ dnp: false, inBom: true, onBoard: true });
  });

  it("takes a flag from any of a part's units", async () => {
    // U1's first unit alone is off the board; its others on this sheet and the next are not.
    const flagged = buildDeviceIndex(await loadMini({ "mini.kicad_sch": miniSheetWithFlags("066", { on_board: "no" }) }));

    expect(flagged.byRef.get("U1")!.units.length).toBeGreaterThan(1);
    expect(flagged.byRef.get("U1")).toMatchObject({ dnp: false, inBom: true, onBoard: false });
  });

  it("names a symbol of a reused sheet by the instance it is seen on", () => {
    const r11 = index.byRef.get("R11")!.units[0]!;
    expect(index.refAt(path("/ChanA/"), r11.symbol)).toBe("R11");
    expect(index.refAt(path("/ChanB/"), r11.symbol)).toBe("R21");
  });
});

describe("symbolNet", () => {
  it("gives a power symbol the net it stands for", () => {
    const root = loaded.sheets.get(loaded.project.instances[0]!.file)!;
    const power = root.symbols.find((s) => s.fields.find((f) => f.name === "Reference")?.value.startsWith("#PWR"))!;
    const value = power.fields.find((f) => f.name === "Value")!.value;
    expect(loaded.netlist.nets[symbolNet(loaded.netlist, path("/"), power.uuid)]?.name).toBe(value);
    expect(symbolNet(loaded.netlist, path("/"), "no-such-symbol")).toBe(-1);
  });
});

describe("pinPlacement", () => {
  it("finds a pin's sheet and symbol, among the given nets when asked", () => {
    expect(pinPlacement(NETLIST, "Z2", "1")).toEqual({ sheet: "/R/V/L", symbol: "Z2" });
    expect(pinPlacement(NETLIST, "Z5", "1", [2])).toEqual({ sheet: "/R/C", symbol: "Z5" });
    expect(pinPlacement(NETLIST, "Z2", "1", [2])).toBeUndefined();
  });

  it("has no placement for unknown pins, nor for a reference used twice", () => {
    const twice: SchNetlist = { ...NETLIST, nets: [...NETLIST.nets, { id: 3, name: "/Y", sheets: ["/R"], nodes: [{ ref: "Z1", pin: "1", pinType: "passive", unit: 1, sheet: "/R", symbol: "other" }] }] };
    expect(pinPlacement(NETLIST, "Z1", "2")).toBeUndefined();
    expect(pinPlacement(twice, "Z1", "1")).toBeUndefined();
  });
});
