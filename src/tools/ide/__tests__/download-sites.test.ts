/**
 * Every browser download goes through persistence.triggerDownload.
 *
 * The ad-hoc pattern — create an object URL, click a detached anchor, revoke synchronously —
 * silently produces no file in Firefox and Safari (the anchor must be in the document and
 * the URL must outlive the click). Seven copies of it shipped alongside the one correct
 * helper; this keeps it at one.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const OWNER = path.join("src", "tools", "ide", "lib", "persistence.ts");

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
  it("create object URLs only inside persistence.triggerDownload", () => {
    const offenders = sourceFiles(path.join(root, "src", "tools", "ide"))
      .filter((f) => readFileSync(f, "utf8").includes("URL.createObjectURL("))
      .map((f) => path.relative(root, f))
      .filter((f) => f !== OWNER);
    expect(offenders).toEqual([]);
  });
});
