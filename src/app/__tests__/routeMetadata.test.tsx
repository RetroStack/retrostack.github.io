/** @jest-environment jsdom */

/**
 * Every route's metadata, in one table.
 *
 * `src/app/` is meant to be thin — metadata, error boundaries, suspense
 * fallbacks — and the repo convention puts business logic in views, so low
 * coverage here is partly by design. What is *not* by design is that the
 * titles, descriptions and `robots` directives were entirely unasserted: a
 * route shipped with no title, or a dev route that quietly became indexable,
 * would reach production with nothing to catch it.
 *
 * The table is built by walking the route tree rather than by listing routes,
 * so a new page is held to the same rules the day it is added.
 */
/*
 * Four modules construct a Worker from `new URL(..., import.meta.url)`, which
 * ts-jest's CommonJS output cannot compile — the reason three of them exist as
 * separate factory modules in the first place. Walking the route tree imports
 * every page, so it reaches all four transitively. Nothing here calls them.
 */
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({
  createRenderWorker: () => {
    throw new Error("not reachable from a metadata test");
  },
}));
jest.mock("@/tools/character-editor/lib/import/fontImportWorkerFactory", () => ({
  createFontImportWorker: () => {
    throw new Error("not reachable from a metadata test");
  },
}));
jest.mock("@/tools/ide/lib/use-emulator-worker", () => ({
  useEmulatorWorker: () => ({}),
}));
jest.mock("@/tools/schematics/worker/importWorkerFactory", () => ({
  createImportWorker: () => {
    throw new Error("not reachable from a metadata test");
  },
}));

import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";

const root = process.cwd();

/** Every `page.tsx` under `src/app`, as a repo-relative path. */
const ROUTE_FILES = globSync("src/app/**/page.tsx", { cwd: root }).sort();

/** The URL a route file serves, derived from its path. */
function routeOf(file: string): string {
  const url = file.replace(/^src\/app/, "").replace(/\/page\.tsx$/, "");
  return url === "" ? "/" : url;
}

type RouteModule = {
  default?: unknown;
  metadata?: Metadata;
  generateMetadata?: unknown;
  generateStaticParams?: () => unknown[];
  dynamicParams?: boolean;
};

function load(file: string): RouteModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the whole point is to walk a directory at runtime
  return require(path.join(root, file)) as RouteModule;
}

/**
 * The two routes that export no `metadata` object.
 *
 * The home page is deliberate — it inherits the root layout's title and
 * description, which are the site's own. The character editor's shared page is
 * not: it is a `"use client"` component, and a client module cannot export
 * `metadata` at all, so a shared-character-set link falls back to the site
 * default in the browser tab and in every link preview. That is a consequence
 * of the page being a stateful view living in the routing layer, which
 * `docs/follow-ups.md` §2 already flags. Recorded here as an exception with a
 * reason, not fixed.
 */
const WITHOUT_METADATA = new Set([
  "src/app/page.tsx",
  "src/app/tools/character-rom-editor/shared/page.tsx",
]);

describe("the route tree", () => {
  it("was found", () => {
    // A glob that silently matches nothing would make every test below vacuous.
    expect(ROUTE_FILES.length).toBeGreaterThan(40);
  });

  it.each(ROUTE_FILES)("%s exports a page component", (file) => {
    expect(typeof load(file).default).toBe("function");
  });

  it.each(ROUTE_FILES.filter((file) => !WITHOUT_METADATA.has(file)))(
    "%s gives the page a title and a description",
    (file) => {
      const { metadata, generateMetadata } = load(file);

      if (!metadata) {
        // A dynamic route computes its metadata per slug instead.
        expect(typeof generateMetadata).toBe("function");
        return;
      }

      expect(typeof metadata.title).toBe("string");
      expect((metadata.title as string).length).toBeGreaterThan(0);
      // The site name belongs in every tab and every link preview.
      expect(metadata.title).toMatch(/RetroStack/);
      expect(typeof metadata.description).toBe("string");
      expect((metadata.description as string).length).toBeGreaterThan(0);
    },
  );

  it("accounts for every page that exports no metadata", () => {
    const missing = ROUTE_FILES.filter((file) => {
      const route = load(file);
      return !route.metadata && typeof route.generateMetadata !== "function";
    });

    // If a new route lands without metadata, this fails rather than the
    // exception list quietly growing.
    expect(missing.sort()).toEqual([...WITHOUT_METADATA].sort());
  });

  it("keeps every /dev route out of the index", () => {
    const devRoutes = ROUTE_FILES.filter((file) => file.startsWith("src/app/dev/"));
    expect(devRoutes.length).toBeGreaterThan(0);

    for (const file of devRoutes) {
      const { metadata } = load(file);
      // Discovery-only gating: there is no access control on these pages, so
      // the one thing keeping them out of search results is this directive.
      expect(metadata?.robots).toMatchObject({ index: false, follow: false });
    }
  });

  it("indexes every route that is not a dev route", () => {
    for (const file of ROUTE_FILES.filter((entry) => !entry.startsWith("src/app/dev/"))) {
      const { metadata } = load(file);
      if (!metadata?.robots) continue;
      expect(metadata.robots).not.toMatchObject({ index: false });
    }
  });

  it("gives each route a distinct title", () => {
    const titles = ROUTE_FILES.map((file) => load(file).metadata?.title).filter(
      (title): title is string => typeof title === "string",
    );

    // Two routes sharing a tab title is how a user loses track of which one
    // they are on.
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("names every route it found", () => {
    // The list is the point: it makes an accidentally deleted route visible in
    // a diff.
    expect(ROUTE_FILES.map(routeOf)).toContain("/");
    expect(ROUTE_FILES.map(routeOf)).toContain("/tools");
    expect(ROUTE_FILES.map(routeOf)).toContain("/resources/components/[slug]");
  });
});

describe("the component catalog's dynamic route", () => {
  const FILE = "src/app/resources/components/[slug]/page.tsx";

  it("generates every slug at build time and refuses the rest", () => {
    const route = load(FILE);

    // The catalog is fully static: `dynamicParams = false` is what makes an
    // unknown slug a build-time 404 rather than a runtime one, which a static
    // export has no way to serve.
    expect(route.dynamicParams).toBe(false);

    const params = route.generateStaticParams!() as { slug: string }[];
    expect(params.length).toBeGreaterThan(0);
    for (const entry of params) expect(typeof entry.slug).toBe("string");
  });

  it("titles each part page after the part", async () => {
    const route = load(FILE);
    const generateMetadata = route.generateMetadata as (args: {
      params: Promise<{ slug: string }>;
    }) => Promise<Metadata>;

    const [{ slug }] = route.generateStaticParams!() as { slug: string }[];
    const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });

    expect(metadata.title).toMatch(/Component Catalog - RetroStack$/);
    expect(typeof metadata.description).toBe("string");
  });

  it("falls back to a generic title for a slug the catalog does not have", async () => {
    const route = load(FILE);
    const generateMetadata = route.generateMetadata as (args: {
      params: Promise<{ slug: string }>;
    }) => Promise<Metadata>;

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "not-a-part" }) });

    expect(metadata.title).toBe("Component - RetroStack");
  });
});

describe("the KiCad Viewer's project route", () => {
  const FILE = "src/app/tools/schematics/[projectId]/page.tsx";
  type ProjectMetadata = (args: { params: Promise<{ projectId: string }> }) => Promise<Metadata>;
  const index = (JSON.parse(readFileSync(path.join(root, "public/data/schematics/index.json"), "utf8")) as { projects: { id: string; stats: Record<string, number> }[] }).projects;

  it("generates a page for every hosted project and refuses the rest", () => {
    const route = load(FILE);
    expect(route.dynamicParams).toBe(false);
    const params = route.generateStaticParams!() as { projectId: string }[];
    expect(params.map((entry) => entry.projectId).sort()).toEqual(index.map((project) => project.id).sort());
    // The folder names the viewer's own routes use can never be project ids.
    expect(params.map((entry) => entry.projectId)).not.toContain("view");
    expect(params.map((entry) => entry.projectId)).not.toContain("import");
  });

  it("titles each project page after the project, distinctly", async () => {
    const generateMetadata = load(FILE).generateMetadata as ProjectMetadata;
    const pages = await Promise.all(index.map(async (project) => ({ project, metadata: await generateMetadata({ params: Promise.resolve({ projectId: project.id }) }) })));
    for (const { project, metadata } of pages) {
      expect(metadata.title).toMatch(/ - KiCad Viewer - RetroStack$/);
      // A board is described as one; a keyboard matrix without a PCB would not be.
      expect(metadata.description).toMatch(project.stats.footprints ? /schematic and PCB/ : /^The schematic of/);
    }
    const titles = pages.map(({ metadata }) => metadata.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("falls back to a generic title for an id the index does not have", async () => {
    const generateMetadata = load(FILE).generateMetadata as ProjectMetadata;
    const metadata = await generateMetadata({ params: Promise.resolve({ projectId: "not-a-project" }) });
    expect(metadata.title).toBe("KiCad Project - RetroStack");
  });
});
