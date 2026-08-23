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

const root = process.cwd();

describe("monaco is self-hosted", () => {
  it("configures the loader with a same-origin path", () => {
    const src = readFileSync(
      path.join(root, "src/tools/ide/components/editor/MonacoEditor.tsx"),
      "utf8",
    );
    expect(src).toContain('loader.config({ paths: { vs: "/monaco/vs" } })');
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
