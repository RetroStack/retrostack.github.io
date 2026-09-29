/**
 * Builds src/tools/schematics/lib/render/text/newstrokeGlyphs.json from KiCad's CC0 Newstroke sources.
 *
 *   npm run schematics:font [-- --verify path/to/newstroke_font.cpp]
 *
 * Sources (font.kicad_sym, symbol.kicad_sym, charlist.txt, README.txt) are downloaded
 * from the pinned KiCad commit into .cache/schematics/newstroke/.
 * With --verify, the result is compared to KiCad's compiled newstroke_font.cpp.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compileNewstroke, parseGlyphLibrary } from "./lib/newstrokeCompiler";

const KICAD_COMMIT = "ce707d0a6c8736cbf4689560be4fee3d6a7f7f5e";
const CACHE_DIR = path.join(".cache", "schematics", "newstroke", KICAD_COMMIT);
const OUTPUT = path.join("src", "tools", "schematics", "lib", "render", "text", "newstrokeGlyphs.json");

async function source(name: string): Promise<string> {
  const file = path.join(CACHE_DIR, name);
  if (!existsSync(file)) {
    const url = `https://raw.githubusercontent.com/KiCad/kicad-source-mirror/${KICAD_COMMIT}/tools/newstroke/${name}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(file, await response.text());
  }
  return readFileSync(file, "utf8");
}

/** String literals of `newstroke_font[]` in KiCad's generated C++ file, starting at U+0020. */
function readCompiledTable(cppPath: string): string[] {
  const text = readFileSync(cppPath, "utf8");
  const start = text.indexOf("newstroke_font[] =");
  const end = text.indexOf("};", start);
  const body = text.slice(start, end);
  const out: string[] = [];
  for (const line of body.split("\n")) {
    const match = /^\s*"((?:[^"\\]|\\.)*)"/.exec(line);
    if (match) out.push(match[1]!.replace(/\\(.)/g, "$1"));
  }
  return out;
}

async function main() {
  const verifyIndex = process.argv.indexOf("--verify");
  const readme = await source("README.txt");
  if (!/Released under CC0/i.test(readme)) throw new Error("Newstroke README no longer states the CC0 licence; review before regenerating");
  // fontconv.py loads the symbol library first and lets the font library override it.
  const glyphs = parseGlyphLibrary(await source("symbol.kicad_sym"));
  for (const [name, glyph] of parseGlyphLibrary(await source("font.kicad_sym"))) glyphs.set(name, glyph);
  // Only the CC0 Latin/Greek/Cyrillic/symbol range; CJK glyphs come from differently licensed sources.
  const compiled = compileNewstroke(glyphs, await source("charlist.txt"), 0x20, 0x2c00);

  const fallback = compiled.glyphs[0x7f - 0x20]!;
  const table = compiled.glyphs.map((g) => (g === fallback ? null : g));
  while (table.length > 0 && table[table.length - 1] === null) table.pop();
  const output = {
    font: "Newstroke",
    author: "Vladimir Uryvaev",
    license: "CC0-1.0",
    source: `https://github.com/KiCad/kicad-source-mirror/tree/${KICAD_COMMIT}/tools/newstroke`,
    firstCodepoint: 0x20,
    fallback,
    glyphs: table,
  };
  writeFileSync(OUTPUT, `${JSON.stringify(output)}\n`);
  console.log(`Wrote ${OUTPUT}: ${table.length} codepoints, ${table.filter((g) => g !== null).length} glyphs, ${compiled.missing.length} missing names`);
  if (compiled.missing.length > 0) console.log(`Missing glyph names (rendered as the fallback): ${compiled.missing.join(", ")}`);

  if (verifyIndex >= 0) {
    const reference = readCompiledTable(process.argv[verifyIndex + 1]!);
    let same = 0;
    const differences: string[] = [];
    compiled.glyphs.forEach((glyph, i) => {
      if (glyph === reference[i]) same++;
      else if (differences.length < 10) differences.push(`U+${(i + 0x20).toString(16).toUpperCase()}: ours=${JSON.stringify(glyph)} kicad=${JSON.stringify(reference[i])}`);
    });
    console.log(`Verify: ${same}/${compiled.glyphs.length} codepoints identical to KiCad's newstroke_font.cpp`);
    for (const line of differences) console.log(`  ${line}`);
    if (same !== compiled.glyphs.length) process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
