import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { readLastFolder, resolveInitialFolder, typeFolderFor, writeLastFolder } from "../folderMemory";

describe("resolveInitialFolder", () => {
  it("saves next to the document already open, ahead of any preference", () => {
    expect(
      resolveInitialFolder({
        currentFolder: "/Projects/c64",
        remembered: "/Songs",
        typeFolder: "/Character ROMs",
      }),
    ).toBe("/Projects/c64");
  });

  it("falls back to where this tool last saved", () => {
    expect(
      resolveInitialFolder({
        remembered: "/My ROMs",
        rememberedExists: true,
        typeFolder: "/Character ROMs",
      }),
    ).toBe("/My ROMs");
  });

  it("skips a remembered folder the user has since deleted", () => {
    // The folders are the user's to remove; resurrecting one would undo that.
    expect(
      resolveInitialFolder({
        remembered: "/Gone",
        rememberedExists: false,
        typeFolder: "/Character ROMs",
        typeFolderExists: true,
      }),
    ).toBe("/Character ROMs");
  });

  it("falls back to the type's own folder", () => {
    expect(resolveInitialFolder({ typeFolder: "/Songs", typeFolderExists: true })).toBe("/Songs");
  });

  it("skips a deleted type folder too", () => {
    expect(resolveInitialFolder({ typeFolder: "/Songs", typeFolderExists: false })).toBe("/");
  });

  it("ends at the root, which always exists", () => {
    expect(resolveInitialFolder({})).toBe("/");
  });

  it("treats an absent existence flag as present, so a caller need not check", () => {
    expect(resolveInitialFolder({ remembered: "/Songs" })).toBe("/Songs");
  });

  it("ignores an empty remembered value rather than treating it as the root", () => {
    expect(resolveInitialFolder({ remembered: "", typeFolder: "/Songs" })).toBe("/Songs");
  });
});

describe("remembering a folder per tool", () => {
  it("keeps each tool's habit separate", () => {
    const storage = createMemoryStorage();

    writeLastFolder("character-editor", "/My ROMs", storage);
    writeLastFolder("chiptune", "/My Songs", storage);

    expect(readLastFolder("character-editor", storage)).toBe("/My ROMs");
    expect(readLastFolder("chiptune", storage)).toBe("/My Songs");
  });

  it("returns null for a tool that has never saved", () => {
    expect(readLastFolder("gal", createMemoryStorage())).toBeNull();
  });

  it("does not fail a completed save when the preference cannot be recorded", () => {
    const storage = createMemoryStorage();
    jest.spyOn(storage, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(() => writeLastFolder("ide", "/Assembly", storage)).not.toThrow();
  });
});

describe("typeFolderFor", () => {
  it("gives a type's default folder", () => {
    expect(typeFolderFor("song")).toBe("/Songs");
  });

  it("gives the root for a type it does not know", () => {
    expect(typeFolderFor("")).toBe("/");
  });
});
