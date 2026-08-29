import { groupNavChildren } from "../navGroups";
import { NAV_ITEMS, TOOL_GROUP_LABELS, TOOL_GROUP_ORDER, type NavChild, type ToolGroup } from "../constants";

function child(label: string, group?: ToolGroup): NavChild {
  return { label, href: `/tools/${label}`, description: `${label} description`, enabled: true, group };
}

describe("groupNavChildren", () => {
  it("returns groups in the given order, not the order the children appear in", () => {
    const children = [child("a", "audio"), child("b", "rom"), child("c", "storage")];

    const groups = groupNavChildren(children, TOOL_GROUP_ORDER);

    expect(groups.map((g) => g.group)).toEqual(["rom", "storage", "audio"]);
  });

  it("keeps children in their original order within a group", () => {
    const children = [child("first", "rom"), child("other", "audio"), child("second", "rom")];

    const groups = groupNavChildren(children, TOOL_GROUP_ORDER);

    expect(groups[0].items.map((i) => i.label)).toEqual(["first", "second"]);
  });

  it("drops groups that have no children, so no heading renders without items", () => {
    const groups = groupNavChildren([child("only", "audio")], TOOL_GROUP_ORDER);

    expect(groups).toHaveLength(1);
    expect(groups[0].group).toBe("audio");
  });

  it("collects untagged children into a trailing bucket rather than dropping them", () => {
    const children = [child("loose"), child("tagged", "rom")];

    const groups = groupNavChildren(children, TOOL_GROUP_ORDER);

    expect(groups.map((g) => g.group)).toEqual(["rom", null]);
    expect(groups[1].items.map((i) => i.label)).toEqual(["loose"]);
  });

  it("treats a group outside the given order as untagged", () => {
    const groups = groupNavChildren([child("odd", "audio")], ["rom"]);

    expect(groups.map((g) => g.group)).toEqual([null]);
    expect(groups[0].items.map((i) => i.label)).toEqual(["odd"]);
  });

  it("omits the untagged bucket when every child is grouped", () => {
    const groups = groupNavChildren([child("a", "rom")], TOOL_GROUP_ORDER);

    expect(groups.map((g) => g.group)).toEqual(["rom"]);
  });

  it("returns a single flat bucket for a section that uses no groups", () => {
    const children = [child("one"), child("two")];

    const groups = groupNavChildren(children, TOOL_GROUP_ORDER);

    expect(groups).toEqual([{ group: null, items: children }]);
  });

  it("returns nothing for no children", () => {
    expect(groupNavChildren([], TOOL_GROUP_ORDER)).toEqual([]);
  });

  it("loses no child, whatever the mix of tagged and untagged", () => {
    const children = [child("a", "rom"), child("b"), child("c", "audio"), child("d", "rom")];

    const groups = groupNavChildren(children, TOOL_GROUP_ORDER);

    expect(groups.flatMap((g) => g.items)).toHaveLength(children.length);
  });
});

describe("the tools taxonomy", () => {
  const toolChildren = NAV_ITEMS.find((item) => item.label === "Tools")?.children ?? [];
  const enabledToolChildren = toolChildren.filter((child) => child.enabled);

  it("assigns every tool in the nav to a group", () => {
    const ungrouped = toolChildren.filter((child) => child.group === undefined);

    expect(ungrouped.map((child) => child.label)).toEqual([]);
  });

  it("renders no catch-all bucket, so every enabled tool sits under a real heading", () => {
    const groups = groupNavChildren(enabledToolChildren, TOOL_GROUP_ORDER);

    expect(groups.some((group) => group.group === null)).toBe(false);
    expect(groups.flatMap((group) => group.items)).toHaveLength(enabledToolChildren.length);
  });

  it("has a label for every group in the display order", () => {
    for (const group of TOOL_GROUP_ORDER) {
      expect(TOOL_GROUP_LABELS[group]).toBeTruthy();
    }
  });
});
