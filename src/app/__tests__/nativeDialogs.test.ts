/**
 * The site asks its questions in its own dialogs.
 *
 * `window.prompt`, `confirm` and `alert` are the browser's: unstyled, in the
 * browser's language, blocking the whole page while they are up, and
 * suppressed outright in some embedded contexts. The tools that arrived as
 * standalone apps used them; the last was the IDE's breakpoint condition.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

/** A call to one of the three, on `window` or bare. A method of something else (`registry.confirm(`) is not one. */
const NATIVE_CALL = /(?<![.\w$])(?:(?:window|globalThis)\.)?(prompt|confirm|alert)\s*\(/;

/** The source without its comments, which talk about these calls freely; the lines stay where they were. */
function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, "")).replace(/^\s*\/\/.*$/gm, "");
}

describe("the browser's own prompt, confirm and alert", () => {
  it("are told apart from methods that share their names", () => {
    expect(NATIVE_CALL.test('const answer = prompt("Name?");')).toBe(true);
    expect(NATIVE_CALL.test("if (window.confirm(question)) go();")).toBe(true);
    expect(NATIVE_CALL.test("await registry.confirm(request);")).toBe(false);
    expect(NATIVE_CALL.test("confirm(input: Infer<S>): AgentConfirmation;")).toBe(true);
    expect(NATIVE_CALL.test("const needsConfirm = true;")).toBe(false);
  });

  it("are called nowhere in the site's code", () => {
    const files = globSync("src/**/*.{ts,tsx}", { cwd: root }).filter((file) => !file.includes("__tests__") && !file.endsWith(".d.ts"));
    expect(files.length).toBeGreaterThan(1000);

    const calls: string[] = [];
    for (const file of files) {
      const lines = code(readFileSync(path.join(root, file), "utf8")).split("\n");
      lines.forEach((line, index) => {
        // A method declared on a type or an object (`confirm(input): Result;`) is a name, not a call.
        if (NATIVE_CALL.test(line) && !/^\s*(?:async\s+)?(?:prompt|confirm|alert)\s*\([^)]*\)\s*(?::|\{)/.test(line)) calls.push(`${file}:${index + 1}: ${line.trim()}`);
      });
    }

    expect(calls).toEqual([]);
  });
});
