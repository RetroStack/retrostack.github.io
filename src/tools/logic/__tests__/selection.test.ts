/**
 * What a click with a modifier does to the selection.
 *
 * A selection is one item or several, of four kinds: devices, wires,
 * junctions and decorations. The helpers that added to it and took from it
 * knew devices only: they rebuilt the selection from its device ids, so a
 * Shift-click on a device dropped every selected decoration, a Shift-click on
 * a decoration replaced a selected device, and a decoration could not be
 * toggled or removed at all.
 */
import { modifySelection, selectionItems } from "@/tools/logic/lib/selection";
import type { DecorationId, DeviceId, JunctionId, SelectionTarget, WireId } from "@/tools/logic/lib/types";

const device = (id: string) => ({ type: "device", deviceId: id as DeviceId }) as const;
const wire = (id: string) => ({ type: "wire", wireId: id as WireId }) as const;
const junction = (id: string) => ({ type: "junction", junctionId: id as JunctionId }) as const;
const decoration = (id: string) => ({ type: "decoration", decorationId: id as DecorationId }) as const;
const multi = (parts: { deviceIds?: string[]; wireIds?: string[]; junctionIds?: string[]; decorationIds?: string[] }): SelectionTarget => ({
  type: "multi",
  deviceIds: (parts.deviceIds ?? []) as DeviceId[],
  wireIds: (parts.wireIds ?? []) as WireId[],
  ...(parts.junctionIds ? { junctionIds: parts.junctionIds as JunctionId[] } : {}),
  ...(parts.decorationIds ? { decorationIds: parts.decorationIds as DecorationId[] } : {}),
});

describe("selectionItems", () => {
  it("lists what a selection holds, of every kind", () => {
    expect(selectionItems(null)).toEqual([]);
    expect(selectionItems(device("D0"))).toEqual([device("D0")]);
    expect(selectionItems(multi({ deviceIds: ["D0"], wireIds: ["W0"], junctionIds: ["J0"], decorationIds: ["R0"] }))).toEqual([device("D0"), wire("W0"), junction("J0"), decoration("R0")]);
  });
});

describe("modifySelection", () => {
  const ITEMS = [
    ["a device", device("D9")],
    ["a wire", wire("W9")],
    ["a junction", junction("J9")],
    ["a decoration", decoration("R9")],
  ] as const;

  describe.each(ITEMS)("%s", (_kind, item) => {
    it("replace: it alone is selected", () => {
      expect(modifySelection(multi({ deviceIds: ["D0", "D1"], decorationIds: ["R0"] }), [item], "replace")).toEqual(item);
    });

    it("add: it joins what is selected, and nothing of another kind is dropped", () => {
      const added = modifySelection(multi({ deviceIds: ["D0"], wireIds: ["W0"], junctionIds: ["J0"], decorationIds: ["R0"] }), [item], "add");

      expect(selectionItems(added)).toEqual(expect.arrayContaining([device("D0"), wire("W0"), junction("J0"), decoration("R0"), item]));
      expect(selectionItems(added)).toHaveLength(5);
    });

    it("add: beside one selected item of another kind it makes a selection of two", () => {
      const other = item.type === "device" ? decoration("R0") : device("D0");

      expect(selectionItems(modifySelection(other, [item], "add"))).toEqual(expect.arrayContaining([other, item]));
    });

    it("add: an item that is selected already changes nothing", () => {
      const before = modifySelection(device("D0"), [item], "add");

      expect(modifySelection(before, [item], "add")).toEqual(before);
    });

    it("remove: it leaves, and the rest stays", () => {
      const before = modifySelection(multi({ deviceIds: ["D0"], decorationIds: ["R0"] }), [item], "add");

      expect(selectionItems(modifySelection(before, [item], "remove"))).toEqual([device("D0"), decoration("R0")]);
    });

    it("toggle: in when it was out, out when it was in", () => {
      const once = modifySelection(device("D0"), [item], "toggle");
      const twice = modifySelection(once, [item], "toggle");

      expect(selectionItems(once)).toEqual(expect.arrayContaining([device("D0"), item]));
      expect(twice).toEqual(device("D0"));
    });
  });

  it("is one item, not a selection of one, when one is left", () => {
    expect(modifySelection(multi({ deviceIds: ["D0"], decorationIds: ["R0"] }), [device("D0")], "remove")).toEqual(decoration("R0"));
    expect(modifySelection(multi({ deviceIds: ["D0", "D1"] }), [device("D0")], "remove")).toEqual(device("D1"));
  });

  it("is nothing when nothing is left", () => {
    expect(modifySelection(device("D0"), [device("D0")], "remove")).toBeNull();
    expect(modifySelection(device("D0"), [], "replace")).toBeNull();
  });

  it("takes several items at once: a range, or what a rubber band caught", () => {
    const range = [device("D1"), device("D2"), device("D3")];

    expect(selectionItems(modifySelection(device("D0"), range, "add"))).toEqual([device("D0"), ...range]);
    expect(selectionItems(modifySelection(multi({ deviceIds: ["D0", "D1"], decorationIds: ["R0"] }), range, "toggle"))).toEqual([device("D0"), device("D2"), device("D3"), decoration("R0")]);
  });

  it("writes a selection of several without the lists that are empty", () => {
    // Other code tells a selection with decorations from one without by whether the list is there.
    expect(modifySelection(device("D0"), [device("D1")], "add")).toEqual({ type: "multi", deviceIds: ["D0", "D1"], wireIds: [] });
    expect(modifySelection(device("D0"), [decoration("R0")], "add")).toEqual({ type: "multi", deviceIds: ["D0"], wireIds: [], decorationIds: ["R0"] });
  });
});
