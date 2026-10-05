import { copiedSet, duplicateSet, editHref, exportHref, metadataFromEdit } from "@/tools/character-editor/lib/library/setActions";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

describe("where a set opens", () => {
  it("edits a set by its id, and exports one or several through the ROM Export wizard", () => {
    expect(editHref("abc")).toBe("/tools/character-rom-editor/edit?id=abc");
    expect(exportHref(["a", "b"])).toBe("/tools/rom-export?ids=a,b&source=character-rom-editor");
  });
});

describe("duplicateSet", () => {
  const set = createMockCharacterSet({ metadata: { id: "a", name: "C64" } });
  const library = () => ({ getById: jest.fn(async (id: string) => (id === "a" ? set : null)), saveAs: jest.fn(async () => "new") });

  it("saves a copy named after the original unless named otherwise", async () => {
    const lib = library();
    await expect(duplicateSet(lib, "a")).resolves.toBe("new");
    expect(lib.saveAs).toHaveBeenCalledWith(set, "C64 (Copy)");
    await duplicateSet(lib, "a", "Mine");
    expect(lib.saveAs).toHaveBeenLastCalledWith(set, "Mine");
  });

  it("saves nothing for a set that is gone", async () => {
    const lib = library();
    await expect(duplicateSet(lib, "gone")).resolves.toBeNull();
    expect(lib.saveAs).not.toHaveBeenCalled();
  });
});

describe("metadataFromEdit", () => {
  it("trims the name, description and locale, and credits the user when no source is given", () => {
    expect(
      metadataFromEdit({ name: " PET ", description: " Graphics ", source: " ", manufacturer: "Commodore", system: "PET", chip: "901447", locale: " US ", tags: ["a"], isPinned: true }),
    ).toEqual({ name: "PET", description: "Graphics", source: "yourself", manufacturer: "Commodore", system: "PET", chip: "901447", locale: "US", tags: ["a"], isPinned: true });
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
