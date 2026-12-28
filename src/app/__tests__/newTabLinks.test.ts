/**
 * Every link that opens a new tab says so.
 *
 * One link on the site told a screen reader that it opens a new tab; twenty
 * others opened one in silence. They are all `NewTabLink` now, which says it,
 * and this keeps a raw `target="_blank"` from coming back.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const SRC = path.join(process.cwd(), "src");

/** The component itself, and the page drawn when the app has failed: it stands alone, on inline styles. */
const ALLOWED = new Set(["core/components/NewTabLink.tsx", "app/global-error.tsx"]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return name === "__tests__" ? [] : sources(file);
    return file.endsWith(".tsx") ? [file] : [];
  });
}

it("opens no new tab but through NewTabLink", () => {
  const raw = sources(SRC)
    .map((file) => path.relative(SRC, file))
    .filter((file) => !ALLOWED.has(file) && /target=["']_blank["']/.test(readFileSync(path.join(SRC, file), "utf8")));

  expect(raw).toEqual([]);
});

it("still has the two files it lets by", () => {
  for (const file of ALLOWED) expect(statSync(path.join(SRC, file)).isFile()).toBe(true);
});
