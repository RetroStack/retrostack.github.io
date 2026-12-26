/*
 * The last step's preview of the formats that are not a binary: source code
 * and JSON as their first lines, a PNG and a reference sheet as the picture.
 * These run where a canvas can be had, which the pictures are drawn on.
 */
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { buildRomExport } from "@/tools/character-editor/lib/export/buildRomExport";
import { buildRomExportPreview, PREVIEW_TEXT_CHARACTERS, PREVIEW_TEXT_LINES, textHead } from "@/tools/character-editor/lib/export/romExportPreview";
import { getDefaultAssemblyOptions, getDefaultCHeaderOptions, getDefaultPngOptions, getDefaultReferenceSheetOptions } from "@/tools/character-editor/lib/export/types";
import type { FormatOptions, SourceCodeFormatOptions, WizardRomEntry } from "@/tools/character-editor/lib/export/wizardTypes";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

const sets = new Map<string, CharacterSet>([
  ["a", createMockCharacterSet({ metadata: { name: "Alpha" }, characterCount: 64 })],
  ["b", createMockCharacterSet({ metadata: { name: "Beta" }, characterCount: 2 })],
]);
const rom = (id: string, colorIndex = 0): WizardRomEntry => ({ id, name: sets.get(id)!.metadata.name, characterCount: sets.get(id)!.characters.length, size: sets.get(id)!.characters.length * 8, colorIndex, type: "character-set" });
const SOURCE: SourceCodeFormatOptions = {
  format: "source-code",
  language: "c-header",
  padding: "right",
  bitDirection: "msb",
  byteOrder: "big",
  cHeaderOptions: getDefaultCHeaderOptions("alpha"),
  assemblyOptions: getDefaultAssemblyOptions("alpha"),
  multiRomOutput: "combined",
};
const json = (prettyPrint: boolean): FormatOptions => ({ format: "json", prettyPrint, includePixelData: true, includeMetadata: true, includeConfig: true });
const png: FormatOptions = { format: "png", pngOptions: getDefaultPngOptions(), multiRomOutput: "combined" };
const sheet = (outputFormat: "png" | "pdf"): FormatOptions => ({ format: "reference-sheet", referenceSheetOptions: { ...getDefaultReferenceSheetOptions(""), outputFormat } });

const saved = async (roms: WizardRomEntry[], options: FormatOptions) => (await buildRomExport(roms, sets, options, "out")).blob;

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

describe("textHead", () => {
  it("is the whole of a short text", () => {
    expect(textHead("one\ntwo\n")).toEqual({ head: "one\ntwo", lineCount: 2, whole: true });
  });

  it("is the first lines of a long one, with how many there are", () => {
    const text = Array.from({ length: 100 }, (_, line) => `line ${line + 1}`).join("\n");

    const { head, lineCount, whole } = textHead(text);

    expect(head.split("\n")).toHaveLength(PREVIEW_TEXT_LINES);
    expect(head.split("\n")[PREVIEW_TEXT_LINES - 1]).toBe(`line ${PREVIEW_TEXT_LINES}`);
    expect([lineCount, whole]).toEqual([100, false]);
  });

  it("is the start of a text that is one long line", () => {
    const { head, lineCount, whole } = textHead("x".repeat(PREVIEW_TEXT_CHARACTERS * 3));

    expect(head).toHaveLength(PREVIEW_TEXT_CHARACTERS);
    expect([lineCount, whole]).toEqual([1, false]);
  });
});

describe("buildRomExportPreview, for the formats that are not a binary", () => {
  it("shows source code's first lines, as the file has them", async () => {
    const text = await (await saved([rom("a")], SOURCE)).text();

    const preview = await buildRomExportPreview([rom("a")], sets, SOURCE, "out");

    expect(preview).toEqual({ type: "code", content: textHead(text).head, meta: { lineCount: textHead(text).lineCount, totalSize: text.length } });
    expect(text.startsWith(preview!.content as string)).toBe(true);
    expect((preview!.content as string).split("\n")).toHaveLength(PREVIEW_TEXT_LINES);
  });

  it("shows JSON's first lines, and the start of JSON written on one line", async () => {
    const pretty = await buildRomExportPreview([rom("a")], sets, json(true), "out");
    const dense = await buildRomExportPreview([rom("a")], sets, json(false), "out");

    expect(pretty).toMatchObject({ type: "json" });
    expect((pretty!.content as string).split("\n")).toHaveLength(PREVIEW_TEXT_LINES);
    expect(dense).toMatchObject({ type: "json", meta: { lineCount: 1 } });
    expect(dense!.content as string).toHaveLength(PREVIEW_TEXT_CHARACTERS);
  });

  it("shows a PNG as the picture Download saves", async () => {
    const file = await saved([rom("b")], png);

    const preview = await buildRomExportPreview([rom("b")], sets, png, "out");

    expect(preview?.type).toBe("image");
    expect(new Uint8Array(await (preview!.content as Blob).arrayBuffer())).toEqual(new Uint8Array(await file.arrayBuffer()));
  });

  it("shows a reference sheet saved as a PNG as that picture", async () => {
    const file = await saved([rom("b")], sheet("png"));

    const preview = await buildRomExportPreview([rom("b")], sets, sheet("png"), "out");

    expect(preview?.type).toBe("image");
    expect((preview!.content as Blob).size).toBe(file.size);
  });

  // A PDF is not a picture a page can show. Its pages are: each is a sheet drawn by the routine the PNG is.
  it("shows a PDF's first page as it is drawn, and says how many pages there are", async () => {
    const one = await buildRomExportPreview([rom("b")], sets, sheet("pdf"), "out");
    const two = await buildRomExportPreview([rom("b"), rom("a", 1)], sets, sheet("pdf"), "out");

    expect(one).toMatchObject({ type: "image", meta: { pageCount: 1 } });
    expect((one!.content as Blob).type).toBe("image/png");
    // The one sheet of the PNG export, drawn with the same options.
    expect((one!.content as Blob).size).toBe((await saved([rom("b")], sheet("png"))).size);
    expect(two).toMatchObject({ type: "image", meta: { pageCount: 2 } });
  });

  it("lists the files of the zips several ROMs are saved as", async () => {
    const separate = { ...SOURCE, multiRomOutput: "separate-zip" } as FormatOptions;

    const preview = await buildRomExportPreview([rom("a"), rom("b", 1)], sets, separate, "out");

    expect(preview).toMatchObject({ type: "files", meta: { fileCount: 2 } });
    expect((preview!.content as string).split("\n").map((line) => line.split("  ")[0])).toEqual(["alpha.h", "beta.h"]);
  });
});
