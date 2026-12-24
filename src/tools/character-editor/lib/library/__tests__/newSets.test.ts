import { createMockCharacter, createMockCharacterSet, createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { blankCharacters, buildNewSet, buildSharedSet, charactersFromSet, copySources, detailsWithDefaults } from "@/tools/character-editor/lib/library/newSets";
import { createDefaultConfig } from "@/tools/character-editor/lib/types";

const details = { name: " Font ", description: " Mine ", source: "", manufacturer: " Acme ", system: "", chip: "", locale: " US ", tags: ["x"] };

describe("buildNewSet", () => {
  it("makes blank characters of the size and count asked for, credited to the user", () => {
    const set = buildNewSet(details, { mode: "new", config: { ...createDefaultConfig(), width: 6, height: 9 }, characterCount: 3 });
    expect(set.characters).toHaveLength(3);
    expect(set.characters[0]!.pixels).toHaveLength(9);
    expect(set.characters[0]!.pixels[0]).toEqual(new Array(6).fill(false));
    expect(set.metadata).toMatchObject({ name: "Font", description: "Mine", manufacturer: "Acme", locale: "US", source: "yourself", origin: "created", isBuiltIn: false, tags: ["x"] });
  });

  it("copies another set's characters, recording where they came from", () => {
    const from = createMockSerializedCharacterSet({ metadata: { id: "src", name: "Source" }, characterCount: 4 });
    const set = buildNewSet(details, { mode: "copy", config: { ...createDefaultConfig(), width: from.config.width, height: from.config.height }, from, anchor: "tl" });
    expect(set.characters).toHaveLength(4);
    expect(set.metadata).toMatchObject({ origin: "copied", copiedFromId: "src", copiedFromName: "Source" });
  });

  it("resizes a copy to new dimensions from the anchor", () => {
    const from = createMockSerializedCharacterSet({ metadata: { id: "src", name: "Source" }, characterCount: 2 });
    const set = buildNewSet(details, { mode: "copy", config: { ...createDefaultConfig(), width: 4, height: 4 }, from, anchor: "tl" });
    expect(set.characters[0]!.pixels).toHaveLength(4);
    expect(set.characters[0]!.pixels[0]).toHaveLength(4);
  });
});

describe("detailsWithDefaults", () => {
  it("fills what was left out with nothing: empty text and no tags", () => {
    expect(detailsWithDefaults({ name: "Font" })).toEqual({ name: "Font", description: "", source: "", manufacturer: "", system: "", chip: "", locale: "", tags: [] });
  });

  it("keeps what was given, the name as it was typed", () => {
    expect(detailsWithDefaults({ name: " Font ", manufacturer: "Acme", tags: ["x"], locale: "US" })).toEqual({
      name: " Font ",
      description: "",
      source: "",
      manufacturer: "Acme",
      system: "",
      chip: "",
      locale: "US",
      tags: ["x"],
    });
  });

  it("carries nothing else across from what it was given", () => {
    const input = { name: "Font", width: 8, preview: true } as { name: string };

    expect(Object.keys(detailsWithDefaults(input)).sort()).toEqual(["chip", "description", "locale", "manufacturer", "name", "source", "system", "tags"]);
  });
});

describe("blankCharacters", () => {
  it("makes unlit glyphs", () => {
    expect(blankCharacters(1, 2, 2)).toEqual([{ pixels: [[false, false], [false, false]] }]);
  });
});

describe("buildSharedSet", () => {
  const shared = createMockCharacterSet({ metadata: { name: "Shared", description: "From a friend" }, characterCount: 2 });
  const link = { name: "Shared", description: "From a friend", characters: shared.characters, config: shared.config };

  it("saves a link's set under the name given, marked as shared", () => {
    expect(buildSharedSet(link, " Mine ").metadata).toMatchObject({ name: "Mine", description: "From a friend", source: "Shared via URL", origin: "shared", isBuiltIn: false });
  });

  it("keeps the link's own name when none is given", () => {
    expect(buildSharedSet(link, "  ").metadata.name).toBe("Shared");
  });
});

describe("copySources", () => {
  const sets = [
    createMockSerializedCharacterSet({ metadata: { id: "a", name: "TRS-80", description: "Model I" } }),
    createMockSerializedCharacterSet({ metadata: { id: "b", name: "PET", description: "Commodore graphics" } }),
  ];

  it("offers every set when nothing is searched", () => {
    expect(copySources(sets, "  ").map((set) => set.metadata.id)).toEqual(["a", "b"]);
  });

  it("matches the name or the description, ignoring case", () => {
    expect(copySources(sets, "trs").map((set) => set.metadata.id)).toEqual(["a"]);
    expect(copySources(sets, "GRAPHICS").map((set) => set.metadata.id)).toEqual(["b"]);
  });
});

describe("charactersFromSet", () => {
  const characters = [createMockCharacter(8, 8, "filled"), createMockCharacter(8, 8, "diagonal"), createMockCharacter(8, 8, "empty")];
  const from = createMockSerializedCharacterSet({ characters });

  it("takes the characters asked for in the source's order, once each", () => {
    expect(charactersFromSet(from, [2, 0, 2], from.config, "tl")).toEqual([characters[0], characters[2]]);
  });

  it("resizes them from the anchor to the open set's size", () => {
    const [taken] = charactersFromSet(from, [1], { ...from.config, width: 4, height: 4 }, "br");
    // The bottom-right 4x4 of a diagonal is its lower half of the diagonal.
    expect(taken!.pixels).toEqual([0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((col) => row === col)));
  });
});
