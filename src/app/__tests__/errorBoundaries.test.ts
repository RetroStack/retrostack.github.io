/*
 * Every route's error boundary says what failed. Eleven routes wrapped their
 * page in a bare <ErrorBoundary>, so a failure in the Logic Simulator, the
 * IDE or the Disassembler was "Something went wrong", the same as anywhere.
 */
import { readdirSync, readFileSync } from "fs";
import { join, relative } from "path";

const APP = join(process.cwd(), "src", "app");

function pages(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : pages(path);
    return entry.name === "page.tsx" ? [path] : [];
  });
}

/** Each <ErrorBoundary ...> opening tag in the file, with its attributes on one line. */
const boundaries = (source: string) => [...source.matchAll(/<ErrorBoundary\b([^>]*)>/g)].map((match) => match[1].replace(/\s+/g, " ").trim());

const ROUTES = pages(APP)
  .map((path) => ({ route: relative(APP, path), tags: boundaries(readFileSync(path, "utf8")) }))
  .filter(({ tags }) => tags.length > 0);

describe("the routes' error boundaries", () => {
  it("are found", () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(30);
  });

  it.each(ROUTES)("$route says what failed", ({ tags }) => {
    for (const tag of tags) {
      const named = /\bsubject=/.test(tag) || (/\btitle=/.test(tag) && /\bmessage=/.test(tag));
      expect({ tag, named }).toEqual({ tag, named: true });
    }
  });

  /*
   * Thirteen tool routes had none, so a failure in them took the whole page
   * to the site's error page, where the route beside them showed its own
   * failure with a retry. The tools hub is a list of links, not a tool.
   */
  it("are on every tool route", () => {
    const bare = pages(join(APP, "tools"))
      .map((path) => relative(APP, path))
      .filter((route) => route !== join("tools", "page.tsx") && !ROUTES.some((wrapped) => wrapped.route === route));
    expect(bare).toEqual([]);
  });

  it("build their words from a subject wherever the words are only that something encountered an error", () => {
    const written = ROUTES.flatMap(({ route, tags }) => tags.filter((tag) => /message="[^"]*encountered an error/.test(tag)).map(() => route));
    expect(written).toEqual([]);
  });
});
