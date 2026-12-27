import { NAV_ITEMS } from "@/core/lib/constants";
import {
  AMBIGUOUS_EXTENSIONS,
  SEEDED_FOLDERS,
  UNKNOWN_TYPE_ID,
  UNKNOWN_TYPE_LABEL,
  VFS_FILE_TYPES,
  allExtensions,
  defaultFolderFor,
  fileTypesForExtension,
  getFileType,
  isAmbiguousName,
  openActionFor,
  openHrefFor,
  proposeTypeId,
  proposeTypeIdForPath,
  resolveExtension,
  typeForFolder,
} from "../fileTypes";
import { normalizePath } from "../path";

const toolHrefs = new Set(
  (NAV_ITEMS.find((item) => item.label === "Tools")?.children ?? []).map((child) => child.href),
);

describe("the registry as data", () => {
  it("gives every type a unique id", () => {
    const ids = VFS_FILE_TYPES.map((type) => type.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never lets two types claim the same primary extension, so saving is unambiguous", () => {
    const primaries = VFS_FILE_TYPES.map((type) => type.primaryExtension);
    expect(new Set(primaries).size).toBe(primaries.length);
  });

  it("lists the primary extension first among a type's accepted extensions", () => {
    for (const type of VFS_FILE_TYPES) {
      expect(type.extensions[0]).toBe(type.primaryExtension);
    }
  });

  it("points every openRoute at a route the navigation actually has", () => {
    for (const type of VFS_FILE_TYPES) {
      if (type.openRoute === null) continue;
      // Editor routes hang off a tool's own entry, so match on the prefix.
      const matches = [...toolHrefs].some((href) => type.openRoute?.startsWith(href));
      expect({ type: type.id, route: type.openRoute, matches }).toEqual({
        type: type.id,
        route: type.openRoute,
        matches: true,
      });
    }
  });

  it("seeds a folder for every type's default", () => {
    for (const type of VFS_FILE_TYPES) {
      expect(SEEDED_FOLDERS).toContain(type.defaultFolder);
    }
  });

  it("seeds each folder once", () => {
    expect(new Set(SEEDED_FOLDERS).size).toBe(SEEDED_FOLDERS.length);
  });

  it("uses absolute, normalised default folders", () => {
    for (const folder of SEEDED_FOLDERS) {
      expect(normalizePath(folder)).toBe(folder);
    }
  });

  it("gives every type a description, because the selector shows it", () => {
    for (const type of VFS_FILE_TYPES) {
      expect(type.description.length).toBeGreaterThan(0);
    }
  });
});

describe("AMBIGUOUS_EXTENSIONS", () => {
  it("lists exactly the extensions more than one type claims", () => {
    const counts = new Map<string, number>();
    for (const type of VFS_FILE_TYPES) {
      for (const ext of type.extensions) counts.set(ext, (counts.get(ext) ?? 0) + 1);
    }
    const expected = new Set([...counts].filter(([, n]) => n > 1).map(([ext]) => ext));
    expect(AMBIGUOUS_EXTENSIONS).toEqual(expected);
  });

  it("includes the ROM extensions three types share", () => {
    expect(AMBIGUOUS_EXTENSIONS.has("rom")).toBe(true);
    expect(AMBIGUOUS_EXTENSIONS.has("bin")).toBe(true);
  });

  it("does not include an extension only one type claims", () => {
    expect(AMBIGUOUS_EXTENSIONS.has("chr")).toBe(false);
    expect(AMBIGUOUS_EXTENSIONS.has("pld")).toBe(false);
  });

  it("flags an ambiguous name so the upload flow can force a confirmation", () => {
    expect(isAmbiguousName("kernal.rom")).toBe(true);
    expect(isAmbiguousName("font.chr")).toBe(false);
  });
});

describe("lookup", () => {
  it("finds a type by id and returns null for an unknown one", () => {
    expect(getFileType("character-rom")?.label).toBe("Character ROM");
    expect(getFileType("nonsense")).toBeNull();
  });

  it("treats the unknown type id as no type at all", () => {
    expect(getFileType(UNKNOWN_TYPE_ID)).toBeNull();
  });

  it("returns every type accepting an extension", () => {
    const ids = fileTypesForExtension("rom").map((type) => type.id);
    expect(ids).toEqual(expect.arrayContaining(["character-rom", "binary-rom", "machine-rom"]));
  });

  it("is case-insensitive about extensions", () => {
    expect(fileTypesForExtension("CHR").map((t) => t.id)).toEqual(["character-rom"]);
  });

  it("deduplicates the extension list", () => {
    const all = allExtensions();
    expect(new Set(all).size).toBe(all.length);
  });

  it("maps a folder back to the type that owns it", () => {
    expect(typeForFolder("/Songs")?.id).toBe("song");
    expect(typeForFolder("/somewhere else")).toBeNull();
  });

  it("falls back to the root when a type has no default folder", () => {
    expect(defaultFolderFor("character-rom")).toBe("/Character ROMs");
    expect(defaultFolderFor(UNKNOWN_TYPE_ID)).toBe("/");
  });
});

describe("proposeTypeId", () => {
  it("prefers the parent folder's own type when the extension is shared", () => {
    expect(proposeTypeId("kernal.rom", "/Character ROMs")).toBe("character-rom");
    expect(proposeTypeId("kernal.rom", "/Machine ROMs")).toBe("machine-rom");
    expect(proposeTypeId("kernal.rom", "/Binary ROMs")).toBe("binary-rom");
  });

  it("still proposes something for a shared extension outside any type folder", () => {
    expect(fileTypesForExtension("rom").map((t) => t.id)).toContain(
      proposeTypeId("kernal.rom", "/"),
    );
  });

  it("prefers the longer extension over the shorter one", () => {
    expect(proposeTypeId("intro.rsong.json", "/")).toBe("song");
    expect(proposeTypeId("circuit.wgl.json", "/")).toBe("schematic");
    // A KiCad project is JSON too, but never a Logic Simulator schematic.
    expect(proposeTypeId("TRS-80 Model I Rev G.kicad.json", "/")).toBe("kicad-project");
    expect(proposeTypeId("board.kicad.json", "/Schematics")).toBe("kicad-project");
  });

  it("proposes the only claimant for an unambiguous extension, wherever it sits", () => {
    expect(proposeTypeId("font.chr", "/")).toBe("character-rom");
    expect(proposeTypeId("font.chr", "/Songs")).toBe("character-rom");
  });

  it("returns the unknown type rather than guessing for an unrecognised extension", () => {
    expect(proposeTypeId("notes.txt", "/")).toBe(UNKNOWN_TYPE_ID);
    expect(proposeTypeId("noextension", "/")).toBe(UNKNOWN_TYPE_ID);
  });

  it("reads name and folder off a full path", () => {
    expect(proposeTypeIdForPath("/Character ROMs/kernal.rom")).toBe("character-rom");
    expect(proposeTypeIdForPath("/font.chr")).toBe("character-rom");
  });
});

describe("resolveExtension", () => {
  it("keeps a two-part extension whole", () => {
    // Reading the text after the last dot would store "json", so a search for
    // rsong.json would miss every song and the extension filter would offer a
    // meaningless "json".
    expect(resolveExtension("intro.rsong.json")).toBe("rsong.json");
    expect(resolveExtension("circuit.wgl.json")).toBe("wgl.json");
    expect(resolveExtension("TRS-80 Model I Rev G.kicad.json")).toBe("kicad.json");
  });

  it("reads an ordinary extension", () => {
    expect(resolveExtension("font.chr")).toBe("chr");
    expect(resolveExtension("FONT.CHR")).toBe("chr");
  });

  it("falls back to the last segment for something unrecognised", () => {
    expect(resolveExtension("notes.txt")).toBe("txt");
    expect(resolveExtension("archive.tar.gz")).toBe("gz");
  });

  it("returns nothing for a name that has no extension", () => {
    expect(resolveExtension("README")).toBe("");
    expect(resolveExtension(".gitignore")).toBe("");
  });
});

describe("openHrefFor", () => {
  it("builds a route string carrying the node id", () => {
    expect(openHrefFor({ id: "abc", typeId: "song" })).toBe(
      "/tools/chiptune-studio/edit/?file=abc",
    );
  });

  it("encodes an id that would otherwise break the query", () => {
    expect(openHrefFor({ id: "a b&c", typeId: "song" })).toBe(
      "/tools/chiptune-studio/edit/?file=a%20b%26c",
    );
  });

  it("opens a character ROM in its editor, by the same parameter as every other type", () => {
    expect(openHrefFor({ id: "abc", typeId: "character-rom" })).toBe("/tools/character-rom-editor/edit/?file=abc");
  });

  it("opens a KiCad project in the viewer's file route", () => {
    expect(openHrefFor({ id: "abc", typeId: "kicad-project" })).toBe("/tools/schematics/view/?file=abc");
  });

  it("returns null for an unknown type, so the card offers no dead link", () => {
    expect(openHrefFor({ id: "abc", typeId: UNKNOWN_TYPE_ID })).toBeNull();
  });
});

/*
 * Some of the types name tools that keep their documents in stores of their
 * own and never read the filesystem. Files offered "Open" for them all the
 * same, and the link landed on a tool that ignored the file it named.
 */
describe("which tools load a file from Files", () => {
  const tools = NAV_ITEMS.find((item) => item.label === "Tools")?.children ?? [];

  it("says so only for the tools that read the link's file", () => {
    const loading = VFS_FILE_TYPES.filter((type) => type.opensFiles).map((type) => type.id);
    // Every type's tool, now. One whose tool does not is listed by leaving it out here.
    expect(loading).toEqual(["character-rom", "binary-rom", "machine-rom", "song", "assembly", "gal-source", "schematic", "kicad-project"]);
  });

  it("names each type's tool as the navigation does, at the navigation's address", () => {
    for (const type of VFS_FILE_TYPES) {
      const tool = tools.find((child) => child.href === type.toolHref);
      expect({ type: type.id, label: tool?.label }).toEqual({ type: type.id, label: type.toolLabel });
      expect(type.openRoute?.startsWith(type.toolHref)).toBe(true);
    }
  });

  it("opens a file whose tool loads it", () => {
    expect(openActionFor({ id: "abc", typeId: "character-rom" })).toEqual({
      href: "/tools/character-rom-editor/edit/?file=abc",
      label: "Open",
      note: null,
    });
  });

  it("only goes to the tool, and says the file is not loaded, for a tool that does not", () => {
    // No registered type's tool is one of those any more. The answer stays for the next type whose
    // tool is not wired to Files yet, and is asked for here by making one say so.
    const unwired = jest.replaceProperty(getFileType("assembly")!, "opensFiles", false);
    try {
      expect(openActionFor({ id: "abc", typeId: "assembly" })).toEqual({
        href: "/tools/ide/",
        label: "Go to Assembly IDE",
        note: "Assembly IDE does not open files from Files yet. This goes to the tool; the file is not loaded.",
      });
    } finally {
      unwired.restore();
    }
  });

  it("opens an assembly source in the Assembly IDE, which takes the file the link names as its program", () => {
    expect(openActionFor({ id: "abc", typeId: "assembly" })).toEqual({ href: "/tools/ide/?file=abc", label: "Open", note: null });
  });

  it("opens a schematic in the Logic Simulator, which takes the file the link names as its sheet", () => {
    expect(openActionFor({ id: "abc", typeId: "schematic" })).toEqual({ href: "/tools/logic/?file=abc", label: "Open", note: null });
  });

  it("opens a GAL source in the GAL Assembler, which takes the file the link names as its source", () => {
    expect(openActionFor({ id: "abc", typeId: "gal-source" })).toEqual({ href: "/tools/gal/?file=abc", label: "Open", note: null });
  });

  it("opens a song in Chiptune Studio's editor, which reads the file the link names", () => {
    expect(openActionFor({ id: "abc", typeId: "song" })).toEqual({ href: "/tools/chiptune-studio/edit/?file=abc", label: "Open", note: null });
  });

  it("opens both kinds of ROM in the binary editor, which reads the file the link names", () => {
    expect(openActionFor({ id: "abc", typeId: "binary-rom" })).toEqual({ href: "/tools/binary-rom-editor/edit/?file=abc", label: "Open", note: null });
    expect(openActionFor({ id: "abc", typeId: "machine-rom" })).toEqual({ href: "/tools/binary-rom-editor/edit/?file=abc", label: "Open", note: null });
  });

  it("offers nothing for a type no tool claims", () => {
    expect(openActionFor({ id: "abc", typeId: UNKNOWN_TYPE_ID })).toBeNull();
  });
});

// "Unrecognised" was typed out in Files, the file list, the type select and the agent's listing.
describe("the label of a file whose type is not known", () => {
  it("is one word, in the site's US spelling", () => {
    expect(UNKNOWN_TYPE_LABEL).toBe("Unrecognized");
  });
});
