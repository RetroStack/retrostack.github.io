/**
 * Guards Monaco self-hosting.
 *
 * The failure mode this protects against is silent: if the loader is not reconfigured, or
 * the assets are not copied, @monaco-editor/loader quietly falls back to fetching Monaco
 * from cdn.jsdelivr.net and everything still *works* — right up until someone is offline
 * or behind a strict CSP.
 *
 * Note that grepping the built bundle for "cdn.jsdelivr.net" is NOT a valid check: the
 * literal lives in the loader's default config object and survives even when unused.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { MONACO_VS_PATH } from "@/core/lib/monaco/themes";

const root = process.cwd();

describe("monaco is self-hosted", () => {
  it("serves Monaco from this origin, from where the copy step stages it", () => {
    expect(MONACO_VS_PATH).toBe("/monaco/vs");
  });

  it.each([
    ["the IDE's editor", "src/tools/ide/components/editor/MonacoEditor.tsx"],
    ["the GAL assembler's editor", "src/tools/gal/components/editor/CodeEditor.tsx"],
  ])("%s configures its loader with that path", (_name, file) => {
    const src = readFileSync(path.join(root, file), "utf8");

    expect(src).toContain("loader.config({ paths: { vs: MONACO_VS_PATH } })");
    // And with nothing else: no second configuration, and no path of its own written as a string.
    expect(src.match(/loader\.config\(/g)).toHaveLength(1);
    expect(src).not.toMatch(/["'`]\/monaco\/vs/);
  });

  it("configures the loader inside the dynamic factory, before <Editor> mounts", () => {
    // If this moved to module scope it would defeat the ssr:false split; if it moved
    // after the mount it would run too late, since <Editor> calls loader.init() on mount.
    const src = readFileSync(
      path.join(root, "src/tools/ide/components/editor/MonacoEditor.tsx"),
      "utf8",
    );
    const factory = src.indexOf('import("@monaco-editor/react")');
    const config = src.indexOf("loader.config(");
    expect(factory).toBeGreaterThan(-1);
    expect(config).toBeGreaterThan(factory);
  });

  it("wires the copy step into dev and build", () => {
    // The staging itself (copy, version stamp, clean re-copy) is covered by
    // src/core/lib/__tests__/copyMonaco.test.ts against a scratch directory.
    const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
    expect(pkg.scripts.predev).toContain("copy-monaco");
    expect(pkg.scripts.prebuild).toContain("copy-monaco");
  });
});
