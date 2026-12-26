/** @jest-environment node */
/*
 * The last step of ROM Export had a placeholder where its preview should be:
 * "Preview will be available in a future update", later a line pointing at
 * the side panel, which shows the first set's characters and not the file.
 */
import { buildRomExport } from "@/tools/character-editor/lib/export/buildRomExport";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { addressMap, buildRomExportPreview, hexDumpHead, PREVIEW_HEX_BYTES } from "@/tools/character-editor/lib/export/romExportPreview";
import type { BinaryFormatOptions, WizardRomEntry } from "@/tools/character-editor/lib/export/wizardTypes";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

const sets = new Map<string, CharacterSet>([
  ["a", createMockCharacterSet({ metadata: { name: "Alpha" }, characterCount: 4 })],
  ["b", createMockCharacterSet({ metadata: { name: "Beta" }, characterCount: 2 })],
  ["big", createMockCharacterSet({ metadata: { name: "Big" }, characterCount: 64 })],
]);
const rom = (id: string, colorIndex = 0): WizardRomEntry => ({ id, name: sets.get(id)!.metadata.name, characterCount: sets.get(id)!.characters.length, size: sets.get(id)!.characters.length * 8, colorIndex, type: "character-set" });
const BINARY: BinaryFormatOptions = { format: "binary", padding: "right", bitDirection: "msb", byteOrder: "big", layoutOptions: getDefaultLayoutOptions("pack") };

describe("hexDumpHead", () => {
  it("writes sixteen bytes to a row, each row led by its offset", () => {
    const bytes = Uint8Array.from({ length: 20 }, (_, index) => index);

    expect(hexDumpHead(bytes)).toBe(["0000: 00 01 02 03 04 05 06 07 08 09 0A 0B 0C 0D 0E 0F", "0010: 10 11 12 13"].join("\n"));
  });

  it("stops at the limit, on a whole row", () => {
    const dump = hexDumpHead(new Uint8Array(1000).fill(0xff), 32);

    expect(dump.split("\n")).toEqual([`0000: ${Array(16).fill("FF").join(" ")}`, `0010: ${Array(16).fill("FF").join(" ")}`]);
    expect(hexDumpHead(new Uint8Array(0))).toBe("");
  });
});

describe("buildRomExportPreview", () => {
  it("shows a binary's first bytes as the file Download saves has them", async () => {
    const roms = [rom("a"), rom("b", 1)];
    const saved = new Uint8Array(await (await buildRomExport(roms, sets, BINARY, "out")).blob.arrayBuffer());

    const preview = await buildRomExportPreview(roms, sets, BINARY, "out");

    expect(preview).toEqual({ type: "hex", content: hexDumpHead(saved), meta: { totalSize: 48 } });
  });

  it("shows the head of a large binary, and says how large it is", async () => {
    const preview = await buildRomExportPreview([rom("big")], sets, BINARY, "big");

    expect(preview?.meta).toEqual({ totalSize: 512 });
    expect((preview?.content as string).split("\n")).toHaveLength(PREVIEW_HEX_BYTES / 16);
  });

  it("follows the layout, as the file does", async () => {
    const slots = { ...BINARY, layoutOptions: { ...getDefaultLayoutOptions("slot"), slotSize: 64, fillerByte: 0xea } } as BinaryFormatOptions;

    const preview = await buildRomExportPreview([rom("a"), rom("b", 1)], sets, slots, "out");

    expect(preview?.meta).toEqual({ totalSize: 128 });
    // Alpha's 32 bytes, then its slot's filler.
    expect((preview?.content as string).split("\n")[2]).toBe(`0020: ${Array(16).fill("EA").join(" ")}`);
  });

  it("lists the files of a split ROM saved as a zip, each with its size", async () => {
    const split = { ...BINARY, layoutOptions: { mode: "split", wordSize: 16, byteOrder: "high-first", outputSeparateFiles: true } } as BinaryFormatOptions;

    // By the names they are saved under, which come from the export's own.
    const preview = await buildRomExportPreview([rom("a")], sets, split, "alpha.bin");

    expect(preview).toEqual({ type: "files", content: "alpha-high.bin  16 B\nalpha-low.bin  16 B", meta: { fileCount: 2 } });
  });

  it("refuses what Download refuses, with its reason", async () => {
    const tooSmall = { ...BINARY, layoutOptions: { ...getDefaultLayoutOptions("slot"), slotSize: 16 } } as BinaryFormatOptions;

    await expect(buildRomExportPreview([rom("a")], sets, tooSmall, "alpha")).rejects.toThrow('ROM "Alpha" (32 B) exceeds slot size (16 B)');
  });
});

describe("addressMap", () => {
  it("says where each ROM lies in a packed binary", () => {
    expect(addressMap([rom("a"), rom("b", 1)], sets, BINARY)).toEqual([
      { label: "Alpha", start: 0, end: 31, size: 32, filler: false, color: expect.any(String) },
      { label: "Beta", start: 32, end: 47, size: 16, filler: false, color: expect.any(String) },
    ]);
  });

  it("includes what a layout fills between them", () => {
    const slots = { ...BINARY, layoutOptions: { ...getDefaultLayoutOptions("slot"), slotSize: 64 } } as BinaryFormatOptions;

    const map = addressMap([rom("a"), rom("b", 1)], sets, slots)!;

    expect(map.map((row) => [row.start, row.end, row.filler])).toEqual([
      [0, 31, false],
      [32, 63, true],
      [64, 79, false],
      [80, 127, true],
    ]);
  });

  /*
   * Four layouts take a base address, "for display". A link carries it and an
   * agent can set it, and nothing displayed it.
   */
  it("starts at the layout's base address, where it has one", () => {
    const at = (layoutOptions: object) => addressMap([rom("a"), rom("b", 1)], sets, { ...BINARY, layoutOptions } as BinaryFormatOptions)!.map((row) => [row.start, row.end]);

    expect(at({ ...getDefaultLayoutOptions("slot"), slotSize: 64, baseAddress: 0xc000 })).toEqual([
      [0xc000, 0xc01f],
      [0xc020, 0xc03f],
      [0xc040, 0xc04f],
      [0xc050, 0xc07f],
    ]);
    expect(at({ ...getDefaultLayoutOptions("page-aligned"), pageSize: 32, baseAddress: 0x8000 })[0]).toEqual([0x8000, 0x801f]);
    expect(at({ ...getDefaultLayoutOptions("banked"), bankSize: 64, headerFormat: "none", baseAddress: 0x4000 })[0]).toEqual([0x4000, 0x401f]);
    expect(addressMap([rom("a")], sets, { ...BINARY, layoutOptions: { mode: "mirrored", targetSize: 64, baseAddress: 0xe000 } } as BinaryFormatOptions)!.map((row) => row.start)).toEqual([0xe000, 0xe020]);
    // A layout with none starts at the file's first byte.
    expect(at(getDefaultLayoutOptions("pack"))[0]).toEqual([0, 31]);
  });

  // Each is a row on the last step and a row told to an agent: neither is without end, nor two million long.
  it("stays a few rows for a set of no characters, and for one character mirrored into megabytes", () => {
    const more = new Map(sets).set("none", createMockCharacterSet({ metadata: { name: "None" }, characterCount: 0 })).set("one", createMockCharacterSet({ metadata: { name: "One" }, characterCount: 1 }));
    const entry = (id: string): WizardRomEntry => ({ id, name: more.get(id)!.metadata.name, characterCount: more.get(id)!.characters.length, size: more.get(id)!.characters.length * 8, colorIndex: 0, type: "character-set" });
    const mirrored = (targetSize: number) => ({ ...BINARY, layoutOptions: { mode: "mirrored", targetSize, fillerByte: 0 } }) as BinaryFormatOptions;

    expect(addressMap([entry("none")], more, mirrored(16))).toEqual([{ label: "Filler", start: 0, end: 15, size: 16, filler: true, color: expect.any(String) }]);
    expect(addressMap([entry("one")], more, mirrored(16 * 1024 * 1024))?.map((row) => row.label)).toEqual(["One", "Mirrors 1 to 2097151"]);
  });

  it("is none for a format that is not one binary file, and for a layout that cannot be built", () => {
    const split = { ...BINARY, layoutOptions: { mode: "split", wordSize: 16, byteOrder: "high-first", outputSeparateFiles: true } } as BinaryFormatOptions;
    const tooSmall = { ...BINARY, layoutOptions: { ...getDefaultLayoutOptions("slot"), slotSize: 16 } } as BinaryFormatOptions;

    expect(addressMap([rom("a")], sets, split)).toBeNull();
    expect(addressMap([rom("a")], sets, tooSmall)).toBeNull();
    expect(addressMap([rom("a")], sets, { format: "json", prettyPrint: true, includePixelData: true } as never)).toBeNull();
  });
});
