/**
 * pruneGroups takes deleted devices and decorations out of the groups they
 * were in. Nothing did: a deleted member stayed listed, the file was saved
 * with it, and Open refused the file ("Group 'G0' lists device 'D1', which
 * the circuit does not have").
 */

import { groupItems, pruneGroups } from "@/tools/logic/lib/groups";
import type { DecorationId, DeviceId, GroupId, SelectionGroup } from "@/tools/logic/lib/types";

function groups(...list: Array<[string, string[], string[]]>): Map<GroupId, SelectionGroup> {
  return new Map(list.map(([id, deviceIds, decorationIds]) => [id as GroupId, { id: id as GroupId, deviceIds: deviceIds as DeviceId[], decorationIds: decorationIds as DecorationId[] }]));
}
const devices = (...ids: string[]) => ids as DeviceId[];
const decorations = (...ids: string[]) => ids as DecorationId[];

describe("pruneGroups", () => {
  it("takes a deleted device out of its group and keeps the group while two members remain", () => {
    const before = groups(["G0", ["D0", "D1", "D2"], []]);

    const after = pruneGroups(before, devices("D1"), []);

    expect([...after.values()]).toEqual([{ id: "G0", deviceIds: ["D0", "D2"], decorationIds: [] }]);
    // The map it was given is not written to.
    expect(before.get("G0" as GroupId)!.deviceIds).toEqual(["D0", "D1", "D2"]);
  });

  it("takes a deleted decoration out, counting devices and decorations together", () => {
    const after = pruneGroups(groups(["G0", ["D0"], ["R0", "R1"]]), [], decorations("R1"));

    expect([...after.values()]).toEqual([{ id: "G0", deviceIds: ["D0"], decorationIds: ["R0"] }]);
  });

  it("drops a group left with one member, which is no group", () => {
    const after = pruneGroups(groups(["G0", ["D0", "D1"], []], ["G1", ["D2"], ["R0"]]), devices("D1"), decorations("R0"));

    expect(after.size).toBe(0);
  });

  it("leaves other groups as they are", () => {
    const before = groups(["G0", ["D0", "D1"], []], ["G1", ["D2", "D3"], ["R0"]]);

    const after = pruneGroups(before, devices("D0"), []);

    expect([...after.keys()]).toEqual(["G1"]);
    expect(after.get("G1" as GroupId)).toBe(before.get("G1" as GroupId));
  });

  it("returns the same map when no group had any of them", () => {
    const before = groups(["G0", ["D0", "D1"], ["R0"]]);

    expect(pruneGroups(before, devices("D7"), decorations("R7"))).toBe(before);
    expect(pruneGroups(before, [], [])).toBe(before);
  });
});

// A group is selected as one: these are the items a click on any member selects.
describe("groupItems", () => {
  it("is every member of the group, its devices and then its decorations", () => {
    const [group] = [...groups(["G0", ["D0", "D2"], ["R1"]]).values()];

    expect(groupItems(group)).toEqual([
      { type: "device", deviceId: "D0" },
      { type: "device", deviceId: "D2" },
      { type: "decoration", decorationId: "R1" },
    ]);
  });
});
