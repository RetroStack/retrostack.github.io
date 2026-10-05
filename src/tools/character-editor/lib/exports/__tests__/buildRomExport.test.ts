/** @jest-environment node */
import { buildRomExport, sourceCodeText, toRomEntries } from "@/tools/character-editor/lib/exports/buildRomExport";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import { getDefaultAssemblyOptions, getDefaultCHeaderOptions } from "@/tools/character-editor/lib/exports/types";
import type { BinaryFormatOptions, SourceCodeFormatOptions, WizardRomEntry } from "@/tools/character-editor/lib/exports/wizardTypes";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

const sets = new Map<string, CharacterSet>([
  ["a", createMockCharacterSet({ metadata: { name: "Alpha" }, characterCount: 4 })],
  ["b", createMockCharacterSet({ metadata: { name: "Beta" }, characterCount: 2 })],
]);
const rom = (id: string, colorIndex: number): WizardRomEntry => ({ id, name: sets.get(id)!.metadata.name, characterCount: sets.get(id)!.characters.length, size: sets.get(id)!.characters.length * 8, colorIndex, type: "character-set" });
const BINARY: BinaryFormatOptions = { format: "binary", padding: "right", bitDirection: "msb", byteOrder: "big", layoutOptions: getDefaultLayoutOptions("pack") };
const SOURCE: SourceCodeFormatOptions = {
  format: "source-code",
  language: "assembly",
  padding: "right",
  bitDirection: "msb",
  byteOrder: "big",
  cHeaderOptions: getDefaultCHeaderOptions("alpha"),
  assemblyOptions: getDefaultAssemblyOptions("alpha"),
  multiRomOutput: "combined",
};

describe("toRomEntries", () => {
  it("keeps the wizard's order, each ROM with its characters and its own colour", () => {
    const entries = toRomEntries([rom("b", 0), rom("a", 1)], sets);
    expect(entries.map((entry) => [entry.name, entry.characters.length])).toEqual([
      ["Beta", 2],
      ["Alpha", 4],
    ]);
    expect(new Set(entries.map((entry) => entry.color)).size).toBe(2);
  });
});

describe("buildRomExport", () => {
  it("packs the ROMs' bytes in order, naming the file .bin", async () => {
    const { blob, filename } = await buildRomExport([rom("a", 0), rom("b", 1)], sets, BINARY, "both");
    expect(filename).toBe("both.bin");
    expect(new Uint8Array(await blob.arrayBuffer())).toHaveLength((4 + 2) * 8);
  });

  it("gives source code as the text Copy copies, swapping the extension for the language", async () => {
    const { blob, filename } = await buildRomExport([rom("a", 0)], sets, SOURCE, "alpha.h");
    expect(filename).toBe("alpha.asm");
    expect(await blob.text()).toBe(sourceCodeText([sets.get("a")!], SOURCE));
  });

  it("zips one file per ROM when asked for separate files", async () => {
    const { blob, filename } = await buildRomExport([rom("a", 0), rom("b", 1)], sets, { ...SOURCE, multiRomOutput: "separate-zip" }, "both.asm");
    expect(filename).toBe("both.zip");
    expect(new Uint8Array(await blob.arrayBuffer()).slice(0, 2)).toEqual(new Uint8Array([0x50, 0x4b]));
  });

  it("refuses when none of the ROMs has loaded", async () => {
    await expect(buildRomExport([rom("a", 0)], new Map(), BINARY, "x")).rejects.toThrow("No character sets loaded");
  });
});
