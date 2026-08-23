/**
 * Every user-file read goes through readFileBytes, whose failure path is tested; a bare
 * FileReader is how the eight silent sites came to be.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name === "__tests__") continue;
    if (statSync(full).isDirectory()) sourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

describe("user file reads", () => {
  it("never construct a FileReader directly", () => {
    const root = process.cwd();
    const offenders = sourceFiles(path.join(root, "src", "tools", "ide"))
      .filter((f) => readFileSync(f, "utf8").includes("new FileReader("))
      .map((f) => path.relative(root, f));
    expect(offenders).toEqual([]);
  });
});
