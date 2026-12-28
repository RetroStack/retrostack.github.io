import { copiedSet, duplicateSet, editHref, exportHref, freeSetName, metadataFromEdit, mergeDetails } from "@/tools/character-editor/lib/library/setActions";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

describe("where a set opens", () => {
  it("edits a set by its id, and exports one or several through the ROM Export wizard", () => {
    expect(editHref("abc")).toBe("/tools/character-rom-editor/edit?id=abc");
    expect(exportHref(["a", "b"])).toBe("/tools/rom-export?ids=a,b&source=character-rom-editor");
  });

  // An id went into the address as it stood: one with an & in it named another parameter.
  it("writes an id into the address as one value, whatever is in it", () => {
    expect(editHref("x&id=y")).toBe("/tools/character-rom-editor/edit?id=x%26id%3Dy");
    expect(exportHref(["a&source=x", "b c"])).toBe("/tools/rom-export?ids=a%26source%3Dx,b%20c&source=character-rom-editor");
    expect(new URL(editHref("x&id=y"), "https://example.test").searchParams.get("id")).toBe("x&id=y");
    expect(new URL(exportHref(["a&source=x", "b c"]), "https://example.test").searchParams.get("ids")).toBe("a&source=x,b c");
  });
});

describe("duplicateSet", () => {
  const set = createMockCharacterSet({ metadata: { id: "a", name: "C64" } });
  const library = (taken: string[] = []) => ({
    getById: jest.fn(async (id: string) => (id === "a" ? set : null)),
    saveAs: jest.fn(async () => "new"),
    nameExists: jest.fn(async (name: string) => taken.includes(name)),
  });

  it("saves a copy named after the original unless named otherwise", async () => {
    const lib = library();
    await expect(duplicateSet(lib, "a")).resolves.toBe("new");
    expect(lib.saveAs).toHaveBeenCalledWith(set, "C64 (Copy)");
    await duplicateSet(lib, "a", "Mine");
    expect(lib.saveAs).toHaveBeenLastCalledWith(set, "Mine");
  });

  it("picks a free name for the copy when the usual one is taken, and leaves a chosen name alone", async () => {
    const lib = library(["C64 (Copy)", "C64 (Copy) (2)", "Mine"]);
    await duplicateSet(lib, "a");
    expect(lib.saveAs).toHaveBeenLastCalledWith(set, "C64 (Copy) (3)");
    await duplicateSet(lib, "a", "Mine");
    expect(lib.saveAs).toHaveBeenLastCalledWith(set, "Mine");
  });

  it("saves nothing for a set that is gone", async () => {
    const lib = library();
    await expect(duplicateSet(lib, "gone")).resolves.toBeNull();
    expect(lib.saveAs).not.toHaveBeenCalled();
  });
});

describe("freeSetName", () => {
  const taken = (...names: string[]) => async (name: string) => names.includes(name);

  it("keeps a name nothing holds, trimmed", async () => {
    await expect(freeSetName("  PET ", taken())).resolves.toBe("PET");
  });

  it("counts up until a name is free", async () => {
    await expect(freeSetName("PET", taken("PET", "PET (2)"))).resolves.toBe("PET (3)");
  });
});

describe("metadataFromEdit", () => {
  it("trims the name, description and locale, and credits the user when no source is given", () => {
    expect(
      metadataFromEdit({ name: " PET ", description: " Graphics ", source: " ", manufacturer: "Commodore", system: "PET", chip: "901447", locale: " US ", tags: ["a"], isPinned: true }),
    ).toEqual({ name: "PET", description: "Graphics", source: "yourself", manufacturer: "Commodore", system: "PET", chip: "901447", locale: "US", tags: ["a"], isPinned: true });
  });
});

describe("mergeDetails", () => {
  const metadata = createMockCharacterSet({
    metadata: { name: "PET", description: "Graphics", source: "dump", manufacturer: "Commodore", system: "PET", chip: "901447", locale: "US", tags: ["a"], isPinned: true },
  }).metadata;

  it("lays the details given over the ones there, and keeps the rest", () => {
    expect(mergeDetails(metadata, { name: " PET 2001 ", chip: "901447-10" })).toEqual({
      name: "PET 2001",
      description: "Graphics",
      source: "dump",
      manufacturer: "Commodore",
      system: "PET",
      chip: "901447-10",
      locale: "US",
      tags: ["a"],
      isPinned: true,
    });
  });

  it("takes an empty text as the detail cleared, and credits the user when the source is cleared", () => {
    const merged = mergeDetails(metadata, { description: "", source: "", tags: [] });

    expect(merged).toMatchObject({ description: "", source: "yourself", tags: [] });
  });

  it("pins or unpins only when told to", () => {
    expect(mergeDetails(metadata, {}).isPinned).toBe(true);
    expect(mergeDetails(metadata, {}, false).isPinned).toBe(false);
  });

  it("gives a set with no tags and no pin an empty list and false, as Edit Metadata would save them", () => {
    const bare = { ...metadata, tags: undefined, isPinned: undefined };

    expect(mergeDetails(bare, {})).toMatchObject({ tags: [], isPinned: false });
  });
});

describe("copiedSet", () => {
  it("copies the editor's characters and size under a new id and name, recording the source", () => {
    const from = createMockCharacterSet({ metadata: { id: "a", name: "C64", isBuiltIn: true, manufacturer: "Commodore" } });
    const editor = { characters: [{ pixels: [[true]] }], config: { ...from.config, width: 1, height: 1 } };
    const copy = copiedSet(from, editor, " Mine ");
    expect(copy.metadata).toMatchObject({ name: "Mine", isBuiltIn: false, origin: "copied", copiedFromId: "a", copiedFromName: "C64", manufacturer: "Commodore" });
    expect(copy.metadata.id).not.toBe("a");
    expect(copy.characters).toBe(editor.characters);
    expect(copy.config).toBe(editor.config);
  });
});
