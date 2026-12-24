/**
 * A set as the library's agent tools return it. An agent reads the result as
 * JSON, so the order of its fields is part of what is published.
 */
import { describeSet } from "@/tools/character-editor/lib/agent/library";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

describe("describeSet", () => {
  it("gives every detail a set has, in the published order", () => {
    const set = createMockSerializedCharacterSet({
      metadata: {
        id: "set-a",
        name: "Alpha",
        description: "The first one",
        manufacturer: "Tandy",
        system: "TRS-80 Model I",
        chip: "MCM6670",
        locale: "US",
        source: "a dump",
        tags: ["rom", "8x8"],
        isBuiltIn: true,
        isPinned: true,
        updatedAt: Date.UTC(2026, 0, 15, 12),
      },
    });

    const described = describeSet(set);

    expect(Object.keys(described)).toEqual([
      "id", "name", "width", "height", "characters", "builtIn", "pinned",
      "description", "manufacturer", "system", "chip", "locale", "source", "tags", "updated",
    ]);
    expect(described).toMatchObject({
      id: "set-a",
      name: "Alpha",
      builtIn: true,
      pinned: true,
      description: "The first one",
      manufacturer: "Tandy",
      system: "TRS-80 Model I",
      chip: "MCM6670",
      locale: "US",
      source: "a dump",
      tags: ["rom", "8x8"],
      updated: "2026-01-15T12:00:00.000Z",
    });
  });

  it("leaves out the details a set does not have, and says a set of the user's is neither built in nor pinned", () => {
    const set = createMockSerializedCharacterSet({
      metadata: { id: "set-b", name: "Beta", description: "", manufacturer: "", system: "", chip: "", locale: "", source: "", tags: [], isBuiltIn: false, isPinned: false },
    });

    expect(Object.keys(describeSet(set))).toEqual(["id", "name", "width", "height", "characters", "pinned", "updated"]);
    expect(describeSet(set).pinned).toBe(false);
  });
});
