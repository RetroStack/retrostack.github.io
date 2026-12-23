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

describe("npm run validate", () => {
  it("runs every check that CI's verify job runs", () => {
    // What a contributor runs before a pull request and what CI then runs had
    // drifted apart: CI built the site and checked the corpus artifacts and the
    // device allowlist, and `validate` did none of the three.
    const workflow = readFileSync(path.join(process.cwd(), ".github", "workflows", "ci.yml"), "utf8");
    const verifyJob = workflow.slice(workflow.indexOf("\n  verify:"), workflow.indexOf("\n  agent-e2e:"));
    const inCi = [...verifyJob.matchAll(/^\s+run: (npm run [\w:]+)$/gm)].map((match) => match[1]);
    const validate = scripts.validate.split(" && ");

    expect(inCi.length).toBeGreaterThan(4);
    expect(validate).toEqual(expect.arrayContaining(inCi));
  });
});

