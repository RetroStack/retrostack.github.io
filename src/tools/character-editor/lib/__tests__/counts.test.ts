/**
 * Counts in the Character ROM Editor are written by `formatCount`.
 *
 * The plural was hand-written in some twenty places ("ROM" + s when the count
 * is not one) and left out in others, which read "1 bytes detected" and
 * "(1 pixels differ)". This holds the editor to the shared helper: a count
 * written by hand again fails here.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(process.cwd(), "src/tools/character-editor");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("counts in the character editor", () => {
  const files = sources(ROOT);

  it("are not pluralised by hand", () => {
    // `n !== 1 ? "s" : ""`, `n === 1 ? "" : "s"` and `n > 1 ? "s" : ""`, and the "(s)" that gives up on choosing.
    const byHand = /(!==|===|>) 1 \? "s?" : "s?"|[a-z]\(s\)[ .`"]/;
    const found = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .map((line, index) => ({ line, at: `${file.slice(ROOT.length + 1)}:${index + 1}` }))
        // A comment may say "character(s)"; an exported file's own text is not the editor's wording.
        .filter(({ line }) => !/^\s*(\/\/|\*|\/\*)/.test(line) && !/lines\.push\(/.test(line))
        .filter(({ line }) => byHand.test(line))
        .map(({ at }) => at),
    );

    expect(files.length).toBeGreaterThan(100);
    expect(found).toEqual([]);
  });
});
