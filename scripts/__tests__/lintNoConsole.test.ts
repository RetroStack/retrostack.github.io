/**
 * @jest-environment node
 *
 * Nothing stopped a `console.log` from shipping: one ran on every page load,
 * from the service worker's registration, until it was noticed. Product code
 * reports through the logger (`src/core/lib/log.ts`), which is the one place
 * that may write whatever it likes; a warning or an error may still be
 * written directly. Scripts and specs print to the console as their output.
 *
 * Checked through ESLint itself, with the repository's own config, so the
 * wiring is covered as well as the rule.
 */

import { spawnSync } from "node:child_process";
import { join } from "node:path";

const ESLINT = join(process.cwd(), "node_modules", ".bin", "eslint");

function consoleProblems(source: string, filename: string): string[] {
  const result = spawnSync(ESLINT, ["--stdin", "--stdin-filename", filename, "--format", "json"], { input: source, encoding: "utf8" });
  const [file] = JSON.parse(result.stdout) as { messages: { ruleId: string | null; line: number; severity: number }[] }[];
  return file.messages.filter((message) => message.ruleId === "no-console").map((message) => `${message.line}:${message.severity === 2 ? "error" : "warn"}`);
}

const CHATTY = `export function chatty(value: number): number {
  console.log("value", value);
  console.info("value", value);
  console.debug("value", value);
  console.warn("value is odd", value);
  console.error("value is wrong", value);
  return value;
}
`;

describe("the lint rule against console output in product code", () => {
  jest.setTimeout(120_000);

  it("fails a log, an info and a debug line in src, and lets a warning and an error through", () => {
    expect(consoleProblems(CHATTY, "src/tools/files/lib/chatty.ts")).toEqual(["2:error", "3:error", "4:error"]);
    expect(consoleProblems(CHATTY, "src/core/components/Chatty.tsx")).toEqual(["2:error", "3:error", "4:error"]);
  });

  it("leaves the logger itself alone: it is the one place that writes them", () => {
    expect(consoleProblems(CHATTY, "src/core/lib/log.ts")).toEqual([]);
  });

  it("leaves tests alone", () => {
    expect(consoleProblems(CHATTY, "src/tools/files/lib/__tests__/chatty.test.ts")).toEqual([]);
  });

  it("leaves scripts and specs alone: the console is their output", () => {
    expect(consoleProblems(CHATTY, "scripts/catalog/chatty.ts")).toEqual([]);
    expect(consoleProblems(CHATTY, "e2e/chatty.spec.ts")).toEqual([]);
  });
});
