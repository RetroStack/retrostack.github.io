/**
 * Reading a font file into the parser.
 *
 * The picker offers .woff2, and the parser cannot read it: the page showed
 * "Failed to parse font: Error: WOFF2 require an external decompressor
 * library, see examples at: https://github.com/…", the parser's note to
 * whoever builds with it. A WOFF2 file is unpacked first, through the Brotli
 * decoder the site ships, and what cannot be read is said in the site's words.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

// The worker's factory reads import.meta.url, which does not compile here; nothing below starts a worker.
jest.mock("../fontImportWorkerFactory", () => ({ createFontImportWorker: jest.fn() }));

import { loadFontFile } from "@/tools/character-editor/lib/import/fontImport";

// A whole font is unpacked and parsed, twice in one case: seconds on a busy machine.
jest.setTimeout(60_000);

const fixture = (name: string) => readFileSync(path.join(process.cwd(), "test-fixtures", "character-editor", name));
const file = (name: string, bytes: Uint8Array | string = fixture(name)) => new File([bytes as BlobPart], name);
const refusal = (loading: Promise<unknown>) =>
  loading.then(
    () => "loaded",
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );

describe("loading a font file", () => {
  it("reads a WOFF2 font as the font it was packed from", async () => {
    const [packed, plain] = await Promise.all([loadFontFile(file("OpenDyslexic3-Regular.woff2")), loadFontFile(file("OpenDyslexic3-Regular.ttf"))]);

    expect(packed.numGlyphs).toBe(930);
    expect(packed.names.fontFamily).toEqual(plain.names.fontFamily);
    for (const letter of "AgQ@8") {
      expect(packed.charToGlyph(letter).getPath(0, 0, 64).commands).toEqual(plain.charToGlyph(letter).getPath(0, 0, 64).commands);
      expect(packed.charToGlyph(letter).advanceWidth).toBe(plain.charToGlyph(letter).advanceWidth);
    }
  });

  it("reads an OpenType-flavoured WOFF2 font too", async () => {
    const packed = await loadFontFile(file("OpenDyslexic-Regular.woff2"));

    expect(packed.numGlyphs).toBe(1927);
    expect(packed.charToGlyph("A").getPath(0, 0, 64).commands.length).toBeGreaterThan(3);
  });

  it("still reads a WOFF font, which the parser unpacks itself", async () => {
    expect((await loadFontFile(file("OpenDyslexic-Regular.woff"))).numGlyphs).toBe(1927);
  });

  it("reads an OpenType font as it is", async () => {
    const font = await loadFontFile(file("OpenDyslexic-Regular.otf"));

    expect(font.numGlyphs).toBe(1927);
    expect(font.charToGlyph("A").getPath(0, 0, 64).commands.length).toBeGreaterThan(3);
  });

  it("says a WOFF2 font that is cut short is damaged", async () => {
    const whole = fixture("OpenDyslexic3-Regular.woff2");

    expect(await refusal(loadFontFile(file("cut.woff2", whole.subarray(0, 4000))))).toBe("This WOFF2 font is damaged and could not be read.");
  });

  it("says a file that is no font could not be read, and keeps the parser's own words out of it", async () => {
    expect(await refusal(loadFontFile(file("notes.ttf", "These are just words, at some length, and no font at all.")))).toBe("This font file could not be read.");
  });
});
