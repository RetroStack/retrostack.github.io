/**
 * The build identifier the bundle carries, which a bug report quotes.
 *
 * `next.config.ts` sets it: the commit CI is building, else the commit checked
 * out here, else "dev".
 */
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const CONFIG = join(process.cwd(), "next.config.ts");

function configWith(env: { GITHUB_SHA?: string }, git?: () => Buffer): { env?: Record<string, string | undefined> } {
  const before = process.env.GITHUB_SHA;
  if (env.GITHUB_SHA === undefined) delete process.env.GITHUB_SHA;
  else process.env.GITHUB_SHA = env.GITHUB_SHA;
  let config: { env?: Record<string, string | undefined> } = {};
  try {
    jest.isolateModules(() => {
      if (git) jest.doMock("node:child_process", () => ({ execFileSync: git }));
      config = (jest.requireActual(CONFIG) as { default: typeof config }).default;
    });
  } finally {
    jest.dontMock("node:child_process");
    if (before === undefined) delete process.env.GITHUB_SHA;
    else process.env.GITHUB_SHA = before;
  }
  return config;
}

describe("the build identifier", () => {
  it("is the short form of the commit CI is building", () => {
    const config = configWith({ GITHUB_SHA: "3a4f3c6b9d2e17f0a1b2c3d4e5f60718293a4b5c" });

    expect(config.env?.NEXT_PUBLIC_BUILD_ID).toBe("3a4f3c6");
  });

  it("is the commit checked out here where CI gave none, as in a local deploy", () => {
    const head = execFileSync("git", ["rev-parse", "--short=7", "HEAD"]).toString().trim();

    const config = configWith({});

    expect(head).toMatch(/^[0-9a-f]{7,}$/);
    expect(config.env?.NEXT_PUBLIC_BUILD_ID).toBe(head);
  });

  it("is dev where there is neither", () => {
    const config = configWith({}, () => {
      throw new Error("not a git repository");
    });

    expect(config.env?.NEXT_PUBLIC_BUILD_ID).toBe("dev");
  });
});
