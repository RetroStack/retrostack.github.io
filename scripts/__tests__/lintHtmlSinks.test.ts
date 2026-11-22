/**
 * @jest-environment node
 *
 * The page's CSP allows inline script, so the lint rules are what stand between
 * a careless `innerHTML` and script injection over the user's stored work.
 * They are checked through ESLint itself, with the repository's own config, so
 * the wiring is covered as well as the rule.
 */

import { spawnSync } from "node:child_process";
import { join } from "node:path";

const ESLINT = join(process.cwd(), "node_modules", ".bin", "eslint");

function lint(source: string, filename: string): string[] {
  const result = spawnSync(ESLINT, ["--stdin", "--stdin-filename", filename, "--format", "json"], {
    input: source,
    encoding: "utf8",
  });
  const [file] = JSON.parse(result.stdout) as { messages: { ruleId: string | null; line: number }[] }[];
  return file.messages
    .filter((message) => message.ruleId === "retrostack/no-html-sinks" || message.ruleId === "react/no-danger")
    .map((message) => `${message.line}:${message.ruleId}`);
}

const SINKS = `export function Sinks({ html, node }: { html: string; node: HTMLElement }) {
  node.innerHTML = html;
  node["outerHTML"] = html;
  node.insertAdjacentHTML("beforeend", html);
  document.write(html);
  const run = new Function(html);
  run();
  return (
    <>
      <iframe srcDoc={html} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
`;

const SAFE = `export function Safe({ text, node }: { text: string; node: HTMLElement }) {
  node.textContent = text;
  const copy = node.innerHTML;
  return <div title={copy}>{text}</div>;
}
`;

describe("lint rules against HTML sinks", () => {
  jest.setTimeout(120_000);

  it("flags every way of turning a string into markup or code", () => {
    expect(lint(SINKS, "src/core/components/Sinks.tsx")).toEqual([
      "2:retrostack/no-html-sinks",
      "3:retrostack/no-html-sinks",
      "4:retrostack/no-html-sinks",
      "5:retrostack/no-html-sinks",
      "6:retrostack/no-html-sinks",
      "10:retrostack/no-html-sinks",
      "11:react/no-danger",
    ]);
  });

  it("leaves reads and text assignment alone", () => {
    expect(lint(SAFE, "src/core/components/Safe.tsx")).toEqual([]);
  });

  it("does not police test fixtures", () => {
    expect(lint(SINKS, "src/core/components/__tests__/Sinks.test.tsx")).toEqual([]);
  });
});
