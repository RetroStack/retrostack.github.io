/**
 * @jest-environment node
 *
 * The step that narrows each exported page's policy to the inline scripts the
 * build wrote. It runs after the build, so it is tested as it runs: as a
 * process, against an export directory.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CONTENT_SECURITY_POLICY } from "@/core/lib/contentSecurityPolicy";

const SCRIPT = join(process.cwd(), "scripts", "stamp-csp.mjs");

/** The layout's policy tag, as the export writes it. */
const LAYOUT_TAG = `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY.replace(/'/g, "&#x27;")}"/>`;
const HOOK = "\n  window.__pwaInstallPrompt = null;\n";
const FLIGHT = 'self.__next_f.push([1,"a:[\\"$\\",\\"div\\",null,{}]\\n"])';

const hashOf = (text: string) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
const page = (head: string, body = "") => `<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`;

/** The policies a page is under, in order, as a browser reads them from its tags. */
function policiesOf(html: string): string[] {
  return [...html.matchAll(/<meta http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"\/>/g)].map((tag) => tag[1].replace(/&#x27;/g, "'"));
}

describe("stamp-csp", () => {
  let out: string;

  const write = (name: string, html: string) => {
    mkdirSync(join(out, name, ".."), { recursive: true });
    writeFileSync(join(out, name), html);
  };
  const read = (name: string) => readFileSync(join(out, name), "utf8");
  const stamp = (dir = out) => {
    const result = spawnSync(process.execPath, [SCRIPT, dir], { encoding: "utf8" });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
  };

  beforeEach(() => {
    out = mkdtempSync(join(tmpdir(), "retrostack-export-"));
  });

  afterEach(() => {
    rmSync(out, { recursive: true, force: true });
  });

  it("puts a page under a second policy that names each of its inline scripts, and leaves the layout's as it was", () => {
    write("index.html", page(`${LAYOUT_TAG}<script>${HOOK}</script>`, `<script src="/_next/static/chunks/a.js" async=""></script><script>${FLIGHT}</script>`));

    const { status, output } = stamp();

    expect(status).toBe(0);
    expect(output).toContain("1 pages: the hashes of 2 inline scripts");
    const [layout, stamped, ...more] = policiesOf(read("index.html"));
    expect(more).toEqual([]);
    expect(layout).toBe(CONTENT_SECURITY_POLICY);
    expect(stamped).toBe(CONTENT_SECURITY_POLICY.replace("script-src 'self' 'unsafe-inline'", `script-src 'self' 'unsafe-inline' ${hashOf(HOOK)} ${hashOf(FLIGHT)}`));
  });

  it("keeps the rest of the policy in the second one, which is judged by itself", () => {
    // With `script-src` alone, a worker is judged by `script-src`, and Monaco's blob workers are refused.
    write("index.html", page(`${LAYOUT_TAG}<script>${HOOK}</script>`));
    stamp();

    const [, stamped] = policiesOf(read("index.html"));

    expect(stamped).toContain("worker-src 'self' blob:");
    expect(stamped.split("; ").map((directive) => directive.split(" ")[0])).toEqual(CONTENT_SECURITY_POLICY.split("; ").map((directive) => directive.split(" ")[0]));
  });

  it("gives every page its own hashes, in whatever folder it is", () => {
    const other = 'self.__next_f.push([1,"b:null\\n"])';
    write("index.html", page(`${LAYOUT_TAG}<script>${HOOK}</script>`, `<script>${FLIGHT}</script>`));
    write("tools/gal/index.html", page(`${LAYOUT_TAG}<script>${HOOK}</script>`, `<script>${other}</script>`));

    expect(stamp().status).toBe(0);

    expect(policiesOf(read("index.html"))[1]).toContain(hashOf(FLIGHT));
    expect(policiesOf(read("index.html"))[1]).not.toContain(hashOf(other));
    expect(policiesOf(read("tools/gal/index.html"))[1]).toContain(hashOf(other));
    expect(policiesOf(read("tools/gal/index.html"))[1]).not.toContain(hashOf(FLIGHT));
  });

  it("reads a script as a browser does", () => {
    const windows = "window.a = 1;\r\nwindow.b = 2;\r";
    write(
      "index.html",
      page(
        `${LAYOUT_TAG}<script>${HOOK}</script>`,
        // An external script is not inline, even when a quoted value holds a `>`; a type and a closing tag in capitals change nothing.
        `<script data-note="a > b" src="/x.js"></script><script type="module">${FLIGHT}</SCRIPT ><script>${windows}</script><script>${HOOK}</script>`,
      ),
    );

    expect(stamp().status).toBe(0);

    const [, stamped] = policiesOf(read("index.html"));
    // Line endings are hashed as line feeds, and a script that is there twice is named once.
    expect(stamped.match(/'sha256-[^']+'/g)).toEqual([hashOf(HOOK), hashOf(FLIGHT), hashOf("window.a = 1;\nwindow.b = 2;\n")]);
  });

  it("changes nothing the second time", () => {
    write("index.html", page(`${LAYOUT_TAG}<script>${HOOK}</script>`, `<script>${FLIGHT}</script>`));
    stamp();
    const once = read("index.html");

    expect(stamp().status).toBe(0);

    expect(read("index.html")).toBe(once);
  });

  it("stops the build rather than ship a page it cannot vouch for", () => {
    write("index.html", page(`${LAYOUT_TAG}<script>${HOOK}</script>`));
    write("no-policy/index.html", page(`<script>${HOOK}</script>`));
    expect(stamp()).toEqual({ status: 1, output: expect.stringContaining("no-policy/index.html: expected the layout's one policy tag, found 0") });

    rmSync(join(out, "no-policy"), { recursive: true });
    write("comment/index.html", page(`${LAYOUT_TAG}<script>var a = "<!--";</script>`));
    expect(stamp()).toEqual({ status: 1, output: expect.stringContaining('comment/index.html: an inline script contains "<!--"') });

    rmSync(join(out, "comment"), { recursive: true });
    write("open/index.html", page(`${LAYOUT_TAG}<script>var a = 1;`));
    expect(stamp()).toEqual({ status: 1, output: expect.stringContaining("open/index.html: a <script> is never closed") });

    expect(stamp(join(out, "missing"))).toEqual({ status: 1, output: expect.stringContaining("No export at") });
  });
});
