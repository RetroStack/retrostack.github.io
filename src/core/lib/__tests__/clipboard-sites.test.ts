/**
 * Every copy and every clipboard read goes through core/lib/clipboard.
 *
 * Eleven places called `navigator.clipboard` themselves. Some did not wait for
 * the answer, some had no handler for a refusal, and three fell back to
 * `document.execCommand("copy")` and reported success whatever it returned.
 * `copyText` and `readText` detect a missing clipboard, fall back, and say
 * what happened; this keeps the callers on them.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const OWNER = path.join("src", "core", "lib", "clipboard.ts");

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name === "__tests__") continue;
    if (statSync(full).isDirectory()) sourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

function offenders(pattern: RegExp): string[] {
  return sourceFiles(path.join(root, "src"))
    .filter((f) => pattern.test(readFileSync(f, "utf8")))
    .map((f) => path.relative(root, f))
    .filter((f) => f !== OWNER);
}

describe("the clipboard", () => {
  it("is written and read only inside core/lib/clipboard", () => {
    expect(offenders(/navigator\.clipboard\s*\??\.\s*(writeText|readText|write|read)\b/)).toEqual([]);
  });

  it("is reached the older way only there too", () => {
    expect(offenders(/execCommand\(\s*["'`](copy|cut|paste)["'`]/)).toEqual([]);
  });
});
