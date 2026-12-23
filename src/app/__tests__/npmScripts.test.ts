/**
 * @jest-environment node
 */
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The npm scripts that have to agree with how the site is built.
 */
const scripts: Record<string, string> = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8")).scripts;
const nextConfig = readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");

describe("npm run start", () => {
  it("serves the static export, which is all a build makes", () => {
    // `next start` refuses to run for a build whose output is a static export.
    expect(nextConfig).toMatch(/output:\s*"export"/);
    expect(scripts.start).not.toMatch(/\bnext start\b/);
    expect(scripts.start).toMatch(/--directory out\b/);
  });
});
