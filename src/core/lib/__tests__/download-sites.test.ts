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
});
