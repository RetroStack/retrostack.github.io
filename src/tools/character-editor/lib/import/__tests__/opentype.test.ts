/**
 * Pins the opentype.js API surface the font importer and its worker rely on
 * (fontImport.ts / fontImportWorker.ts): parse(), unitsPerEm, ascender,
 * descender, names.fontFamily, charToGlyph(), glyph.index, glyph.advanceWidth
 * and glyph.getPath(). The worker path cannot run under jsdom, so this is the
 * automated coverage that a library upgrade does not silently change what the
 * importer calls.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as opentype from "opentype.js";
import { getFontFamilyName } from "@/tools/character-editor/lib/import/fontImportUtils";

const FIXTURE = join(process.cwd(), "test-fixtures", "character-editor", "OpenDyslexic3-Regular.ttf");

function loadFixture(): ArrayBuffer {
  const buffer = readFileSync(FIXTURE);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

describe("opentype.js API surface used by the font importer", () => {
  const font = opentype.parse(loadFixture());

  it("parses a TrueType font with its metrics", () => {
    expect(font.unitsPerEm).toBeGreaterThan(0);
    expect(font.ascender).toBeGreaterThan(0);
    expect(font.descender).toBeLessThan(0);
  });

  it("exposes the family name the importer shows to the user", () => {
    expect(getFontFamilyName(font.names)).toMatch(/OpenDyslexic/i);
  });

  it("maps a character to a glyph with an outline and an advance width", () => {
    const glyph = font.charToGlyph("A");

    expect(glyph.index).toBeGreaterThan(0);
    expect(glyph.advanceWidth).toBeGreaterThan(0);

    const path = glyph.getPath(0, 0, 16);
    expect(path.commands.length).toBeGreaterThan(0);
  });

  it("returns the .notdef glyph (index 0) for a character the font lacks", () => {
    expect(font.charToGlyph("\u{10FFFF}").index).toBe(0);
  });
});

describe("getFontFamilyName", () => {
  it("reads the flat name table of opentype.js 1.x", () => {
    expect(getFontFamilyName({ fontFamily: { en: "Flat Family" } })).toBe("Flat Family");
  });

  it("reads the per-platform name tables of opentype.js 2.x", () => {
    expect(getFontFamilyName({ windows: { fontFamily: { en: "Windows Family" } } })).toBe("Windows Family");
    expect(getFontFamilyName({ macintosh: { fontFamily: { en: "Mac Family" } } })).toBe("Mac Family");
  });

  it("falls back to the full name, then to any language, then to the default", () => {
    expect(getFontFamilyName({ windows: { fullName: { en: "Full Name" } } })).toBe("Full Name");
    expect(getFontFamilyName({ fontFamily: { de: "Nur Deutsch" } })).toBe("Nur Deutsch");
    expect(getFontFamilyName({})).toBe("Unknown Font");
    expect(getFontFamilyName(undefined, "Fallback")).toBe("Fallback");
  });
});
