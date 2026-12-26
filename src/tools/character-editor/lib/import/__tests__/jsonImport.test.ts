/** @jest-environment node */
/*
 * Export All and the export wizard each write the library's sets as JSON, in
 * two shapes, and nothing read either: a backup could be made and not
 * restored. `docs/follow-ups.md` listed it as "Library export has no importer".
 */
import { serializeCharacterSet } from "@/core/lib/rom/codec";
import { exportAllFile } from "@/tools/character-editor/lib/export/exportAll";
import { exportMultipleToJson, exportToJson } from "@/tools/character-editor/lib/export/jsonExport";
import { CHARSETS_JSON_FORMAT } from "@/tools/character-editor/lib/export/jsonFormat";
import type { JsonFormatOptions } from "@/tools/character-editor/lib/export/wizardTypes";
import { JsonImportError, MAX_JSON_IMPORT_SETS, parseCharacterSetsJson } from "@/tools/character-editor/lib/import/jsonImport";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

const ALL: JsonFormatOptions = { format: "json", prettyPrint: true, includePixelData: true, includeMetadata: true, includeConfig: true };

const alpha = (): CharacterSet =>
  createMockCharacterSet({
    metadata: { id: "alpha-id", name: "Alpha", description: "The first", manufacturer: "Acme", system: "A1", chip: "2513", locale: "English", source: "a datasheet", tags: ["test", "8x8"], origin: "binary" },
    characterCount: 4,
  });
const beta = (): CharacterSet => createMockCharacterSet({ metadata: { id: "beta-id", name: "Beta" }, characterCount: 2, config: { width: 5, height: 7, padding: "left", bitDirection: "lsb" } });

const pixelsOf = (set: CharacterSet) => set.characters.map((character) => character.pixels);
const throwing = (text: string) => {
  try {
    parseCharacterSetsJson(text, "file.json");
  } catch (error) {
    return error;
  }
  return null;
};

describe("the files that are written", () => {
  it("say what they are: both shapes carry the format's name, and keep their versions", () => {
    const stored = JSON.parse(exportAllFile([serializeCharacterSet(alpha())]).json);
    const drawn = JSON.parse(exportToJson(alpha(), ALL));
    const several = JSON.parse(exportMultipleToJson([alpha(), beta()], ALL));

    expect([stored.format, stored.version]).toEqual([CHARSETS_JSON_FORMAT, 1]);
    expect([drawn.format, drawn.version]).toEqual([CHARSETS_JSON_FORMAT, "1.0"]);
    expect(several.format).toBe("retrostack-charsets");
    // Named first, where someone opening the file reads it.
    expect(Object.keys(stored)[0]).toBe("format");
    expect(Object.keys(drawn)[0]).toBe("format");
  });
});

describe("restoring what Export All wrote", () => {
  it("gives back every set: its characters, its size and layout, and its details", () => {
    const { json } = exportAllFile([serializeCharacterSet(alpha()), serializeCharacterSet(beta())]);

    const { sets, skipped } = parseCharacterSetsJson(json, "character-sets-export-2026-12-25.json");

    expect(skipped).toEqual([]);
    expect(sets.map((set) => [set.position, set.name, set.characterCount, set.config.width, set.config.height])).toEqual([
      [1, "Alpha", 4, 8, 8],
      [2, "Beta", 2, 5, 7],
    ]);
    const restored = sets[0]!.build();
    expect(pixelsOf(restored)).toEqual(pixelsOf(alpha()));
    expect(restored.config).toEqual(alpha().config);
    expect(restored.metadata).toMatchObject({ name: "Alpha", description: "The first", manufacturer: "Acme", system: "A1", chip: "2513", locale: "English", source: "a datasheet", tags: ["test", "8x8"], origin: "binary" });
    expect(sets[1]!.build().config).toMatchObject({ width: 5, height: 7, padding: "left", bitDirection: "lsb" });
  });

  it("makes each a new set of the user's own, whatever it was", () => {
    const builtIn = createMockCharacterSet({ metadata: { id: "builtin-1", name: "Stock", isBuiltIn: true, builtInVersion: 3, isPinned: true, isLocked: true, copiedFromId: "gone", copiedFromName: "Gone" }, characterCount: 1 });
    const { sets } = parseCharacterSetsJson(exportAllFile([serializeCharacterSet(builtIn), serializeCharacterSet(builtIn)]).json, "backup.json");

    const first = sets[0]!.build().metadata;
    const second = sets[1]!.build().metadata;

    expect(first.id).not.toBe("builtin-1");
    expect(first.id).not.toBe(second.id);
    expect(first).toMatchObject({ isBuiltIn: false, isPinned: true });
    // What ties a set to this library and no other is left behind.
    expect(first).not.toHaveProperty("builtInVersion");
    expect(first).not.toHaveProperty("isLocked");
    expect(first).not.toHaveProperty("copiedFromId");
  });

  it("keeps a set's notes, as notes of the new set", () => {
    const noted = createMockCharacterSet({ metadata: { name: "Noted", notes: [{ id: "n1", text: "Check the descenders", createdAt: 10, updatedAt: 20 }, { id: 7, text: 9 } as never] }, characterCount: 1 });

    const { sets } = parseCharacterSetsJson(exportAllFile([serializeCharacterSet(noted)]).json, "backup.json");

    const notes = sets[0]!.build().metadata.notes!;
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ text: "Check the descenders", createdAt: 10, updatedAt: 20 });
    expect(notes[0]!.id).not.toBe("n1");
  });

  it("reads a file written before the format was named", () => {
    const legacy = JSON.parse(exportAllFile([serializeCharacterSet(alpha())]).json);
    delete legacy.format;

    const { sets } = parseCharacterSetsJson(JSON.stringify(legacy), "old.json");

    expect(pixelsOf(sets[0]!.build())).toEqual(pixelsOf(alpha()));
  });
});

describe("restoring what the export wizard wrote", () => {
  it("gives back every set from its pixels", () => {
    const { sets, skipped } = parseCharacterSetsJson(exportMultipleToJson([alpha(), beta()], ALL), "both.json");

    expect(skipped).toEqual([]);
    expect(sets.map((set) => set.name)).toEqual(["Alpha", "Beta"]);
    expect(pixelsOf(sets[0]!.build())).toEqual(pixelsOf(alpha()));
    expect(pixelsOf(sets[1]!.build())).toEqual(pixelsOf(beta()));
    expect(sets[1]!.build().config).toMatchObject({ width: 5, height: 7, padding: "left", bitDirection: "lsb" });
    expect(sets[0]!.build().metadata).toMatchObject({ name: "Alpha", manufacturer: "Acme", tags: ["test", "8x8"] });
  });

  it("reads a file written before the format was named, and one written on one line", () => {
    const legacy = JSON.parse(exportToJson(alpha(), { ...ALL, prettyPrint: false }));
    delete legacy.format;

    expect(pixelsOf(parseCharacterSetsJson(JSON.stringify(legacy), "old.json").sets[0]!.build())).toEqual(pixelsOf(alpha()));
  });

  // The wizard can leave each part out. What is left may still be a set.
  it("takes the size from the pixels of a file written without its config, and the name from the file without its metadata", () => {
    const bare = exportMultipleToJson([beta(), beta()], { ...ALL, includeConfig: false, includeMetadata: false });

    const { sets } = parseCharacterSetsJson(bare, "My Backup.json");

    expect(sets.map((set) => set.name)).toEqual(["My Backup 1", "My Backup 2"]);
    expect(sets[0]!.config).toMatchObject({ width: 5, height: 7 });
    expect(pixelsOf(sets[0]!.build())).toEqual(pixelsOf(beta()));
  });

  it("passes over a set written without its pixels, and says so", () => {
    const { sets, skipped } = parseCharacterSetsJson(exportMultipleToJson([alpha(), beta()], { ...ALL, includePixelData: false }), "names.json");

    expect(sets).toEqual([]);
    expect(skipped).toEqual([
      { position: 1, name: "Alpha", reason: "It has no character data." },
      { position: 2, name: "Beta", reason: "It has no character data." },
    ]);
  });
});

describe("a file that is not an export", () => {
  it("is refused with what is wrong with it", () => {
    expect(throwing("{not json")).toBeInstanceOf(JsonImportError);
    expect((throwing("{not json") as Error).message).toBe("This file is not JSON.");
    expect((throwing("[1, 2]") as Error).message).toBe("This JSON is not a character set export: it has no list of character sets.");
    expect((throwing('{"characterSets": 5}') as Error).message).toBe("This JSON is not a character set export: it has no list of character sets.");
    expect((throwing('{"format": "retrostack-binary-documents", "characterSets": []}') as Error).message).toBe('This file is a "retrostack-binary-documents" export, not a character set export.');
    expect((throwing('{"format": "retrostack-charsets", "characterSets": []}') as Error).message).toBe("This export holds no character sets.");
  });

  it("is refused when it lists more sets than a library would hold", () => {
    const many = JSON.stringify({ characterSets: Array.from({ length: MAX_JSON_IMPORT_SETS + 1 }, () => ({})) });

    expect((throwing(many) as Error).message).toBe(`This export lists ${(MAX_JSON_IMPORT_SETS + 1).toLocaleString("en-US")} character sets; ${MAX_JSON_IMPORT_SETS.toLocaleString("en-US")} at most can be imported from one file.`);
  });
});

describe("a set that cannot be one", () => {
  const stored = (over: object) => JSON.stringify({ format: CHARSETS_JSON_FORMAT, version: 1, characterSets: [{ ...serializeCharacterSet(alpha()), ...over }, serializeCharacterSet(beta())] });
  const drawn = (over: object) => {
    const file = JSON.parse(exportMultipleToJson([alpha(), beta()], ALL));
    file.characterSets[0] = { ...file.characterSets[0], ...over };
    return JSON.stringify(file);
  };
  const reasonFor = (text: string) => {
    const { sets, skipped } = parseCharacterSetsJson(text, "file.json");
    // The set after it is still read.
    expect(sets.map((set) => set.name)).toEqual(["Beta"]);
    return skipped[0]!.reason;
  };

  it("is passed over, with the reason, and the others are still read", () => {
    expect(reasonFor(stored({ config: { width: 0, height: 8, padding: "right", bitDirection: "msb" } }))).toBe("Its characters are 0x8 pixels; they must be between 1x1 and 255x255.");
    expect(reasonFor(stored({ config: { width: 8.5, height: 8, padding: "right", bitDirection: "msb" } }))).toBe("Its characters are 8.5x8 pixels; they must be between 1x1 and 255x255.");
    expect(reasonFor(stored({ config: "8x8" }))).toBe("It does not say how large its characters are.");
    expect(reasonFor(stored({ binaryData: "!!! not base64 !!!" }))).toBe("Its character data cannot be read.");
    expect(reasonFor(stored({ binaryData: "" }))).toBe("It has no character data.");
    expect(reasonFor(stored({ binaryData: 12 }))).toBe("It has no character data.");
    expect(reasonFor(drawn({ characters: [{ index: 0, pixels: [[true, false]] }] }))).toBe("Character 1 is not 8x8 pixels, as the set's characters are.");
    expect(reasonFor(drawn({ characters: [{ index: 0, pixels: "########" }] }))).toBe("Character 1 is not 8x8 pixels, as the set's characters are.");
    expect(reasonFor(drawn({ characters: [] }))).toBe("It has no character data.");
    expect(reasonFor(JSON.stringify({ characterSets: [null, serializeCharacterSet(beta())] }))).toBe("It is not a character set.");
  });

  it("is passed over when it holds more than a set can", () => {
    // One pixel to a character, 100,000 of them: every one an object with a row of its own once it is built.
    const tiny = { metadata: { name: "Tiny" }, config: { width: 1, height: 1, padding: "right", bitDirection: "msb" }, binaryData: Buffer.alloc(100_000).toString("base64") };

    const { sets, skipped } = parseCharacterSetsJson(JSON.stringify({ characterSets: [tiny] }), "tiny.json");

    expect(sets).toEqual([]);
    expect(skipped[0]!.reason).toBe("It holds 100,000 characters; a set can hold 65,536 at most.");
  });

  it("reads the settings it can and takes the usual ones for the rest", () => {
    const odd = { ...serializeCharacterSet(alpha()), config: { width: 8, height: 8, padding: "middle", bitDirection: 3, byteOrder: "sideways" }, metadata: { name: 42, description: ["x"], tags: ["ok", 5, "x".repeat(200)], origin: "magic", createdAt: "yesterday" } };

    const { sets } = parseCharacterSetsJson(JSON.stringify({ characterSets: [odd] }), "Odd File.json");

    expect(sets[0]!.name).toBe("Odd File");
    const built = sets[0]!.build();
    expect(built.config).toEqual({ width: 8, height: 8, padding: "right", bitDirection: "msb" });
    expect(built.metadata).toMatchObject({ name: "Odd File", description: "", tags: ["ok"], origin: "created", source: "yourself" });
    expect(typeof built.metadata.createdAt).toBe("number");
  });

  it("cuts a name and a description to what the library takes", () => {
    const long = { ...serializeCharacterSet(alpha()), metadata: { name: `  ${"N".repeat(500)}  `, description: "D".repeat(5000) } };

    const built = parseCharacterSetsJson(JSON.stringify({ characterSets: [long] }), "long.json").sets[0]!.build();

    expect(built.metadata.name).toBe("N".repeat(100));
    expect(built.metadata.description).toHaveLength(2000);
  });
});
