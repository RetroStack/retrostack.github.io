/**
 * Every browser download goes through core/lib/download's triggerDownload.
 *
 * The ad-hoc pattern - create an object URL, click a detached anchor, revoke synchronously -
 * silently produces no file in Firefox and Safari (the anchor must be in the document and
 * the URL must outlive the click). Ten copies of it shipped across the tools alongside the
 * one correct helper; this keeps it at one. Setting an anchor's `download` attribute is the
 * signature of a hand-rolled download; object URLs on their own have other legitimate uses
 * (image previews, SVG rasterisation), so they are not what is scanned for.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const OWNER = path.join("src", "core", "lib", "download.ts");

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name === "__tests__") continue;
    if (statSync(full).isDirectory()) sourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

describe("browser downloads", () => {
  it("set an anchor's download attribute only inside triggerDownload", () => {
    const offenders = sourceFiles(path.join(root, "src"))
      .filter((f) => /\.download\s*=/.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(root, f))
      .filter((f) => f !== OWNER);
    expect(offenders).toEqual([]);
  });

  it("never build a Blob from a typed array's buffer", () => {
    // `.buffer` is the whole buffer, whatever part of it the array is a view
    // of: a view written out that way is written out in full. `bytesToBlob`
    // copies the view. Scanned for across lines, since the call is often split.
    const pattern = /new Blob\(\s*\[[^\]]*\.buffer\b/;
    const offenders = sourceFiles(path.join(root, "src"))
      .filter((f) => pattern.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(root, f));
    expect(offenders).toEqual([]);
  });

  it("would catch one", () => {
    const pattern = /new Blob\(\s*\[[^\]]*\.buffer\b/;
    expect(pattern.test('new Blob([data.buffer as ArrayBuffer], { type })')).toBe(true);
    expect(pattern.test('new Blob(\n      [result.bytes.buffer],\n      { type })')).toBe(true);
    expect(pattern.test('new Blob([new Uint8Array(bytes)], { type })')).toBe(false);
  });
});
