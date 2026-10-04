import { CONTENT_SECURITY_POLICY } from "@/core/lib/contentSecurityPolicy";

const directives = new Map(
  CONTENT_SECURITY_POLICY.split(";").map((part) => {
    const [name, ...sources] = part.trim().split(/\s+/);
    return [name, sources] as const;
  }),
);

describe("the Content Security Policy", () => {
  it("lets the page connect to its own origin only, whatever the assistant downloads in its worker", () => {
    expect(directives.get("connect-src")).toEqual(["'self'"]);
  });

  it("evaluates no strings and compiles no WebAssembly on the page", () => {
    expect(directives.get("script-src")).not.toContain("'unsafe-eval'");
    expect(directives.get("script-src")).not.toContain("'wasm-unsafe-eval'");
  });

  it("allows workers from the site and from blob URLs only", () => {
    expect(directives.get("worker-src")).toEqual(["'self'", "blob:"]);
  });
});
