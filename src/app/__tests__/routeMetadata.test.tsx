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
import { NAV_ITEMS, TITLE_TEMPLATE } from "@/core/lib/constants";

const root = process.cwd();

/**
 * The title a tab shows for a route's own title, as Next composes it: the
 * root layout's template around a plain title, and an absolute one as it is.
 */
function tabTitle(title: Metadata["title"]): string | undefined {
  if (typeof title === "string") return TITLE_TEMPLATE.replace("%s", title);
  if (title && typeof title === "object" && "absolute" in title) return title.absolute;
  return undefined;
}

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
 * The one route that exports no `metadata` object: the home page, which
 * inherits the root layout's title and description - the site's own.
 */
const WITHOUT_METADATA = new Set(["src/app/page.tsx"]);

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

      // The site name belongs in every tab and every link preview.
      expect(tabTitle(metadata.title)).toMatch(/\S.* RetroStack/);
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

  /*
   * A page that shows only "Coming Soon" is a placeholder with no sub-pages
   * to list. Five of them were indexable, each describing content the site
   * does not have. They keep their routes and stay out of the index.
   */
  const source = (file: string) => readFileSync(path.join(root, file), "utf8");
  const COMING_SOON = ROUTE_FILES.filter((file) => source(file).includes("<PlaceholderPage") && !source(file).includes("subPages="));

  it("keeps every Coming Soon page out of the index, and its links followed", () => {
    expect(COMING_SOON.map(routeOf)).toEqual([
      "/resources/documentation",
      "/systems/game-consoles",
      "/systems/others",
      "/systems/sdks",
      "/systems/trainer-boards",
    ]);
    for (const file of COMING_SOON) {
      expect(load(file).metadata?.robots).toEqual({ index: false });
    }
  });

  it("indexes every route that is neither a dev route nor a Coming Soon page", () => {
    for (const file of ROUTE_FILES.filter((entry) => !entry.startsWith("src/app/dev/") && !COMING_SOON.includes(entry))) {
      const { metadata } = load(file);
      if (!metadata?.robots) continue;
      expect(metadata.robots).not.toMatchObject({ index: false });
    }
  });

  /*
   * The category pages promised what is not there: the Sorcerer and the
   * Apple I beside the one computer that has a page, build guides for every
   * system, and trainer boards that the navigation names differently.
   */
  describe("what the systems pages say is there", () => {
    const systems = NAV_ITEMS.find((item) => item.label === "Systems")!.children!;
    const navEntry = (href: string) => systems.find((child) => child.href === href)!;
    const said = (file: string) => `${load(file).metadata!.description} ${/description="([^"]*)"/.exec(source(file))![1]}`;

    it("names the one computer that has a page, in the page and in the navigation", () => {
      const copy = `${said("src/app/systems/computers/page.tsx")} ${navEntry("/systems/computers").description}`;

      expect(copy).not.toMatch(/Sorcerer|Apple I\b/);
      expect(said("src/app/systems/computers/page.tsx")).toContain("TRS-80 Model I");
      expect(navEntry("/systems/computers").description).toContain("TRS-80 Model I");
    });

    it("promises no build guides", () => {
      expect(said("src/app/systems/page.tsx")).not.toMatch(/build guides/i);
    });

    it("names the trainer boards the navigation names, and no others", () => {
      const boards = navEntry("/systems/trainer-boards")
        .description.split(", ")
        .filter((name) => !name.startsWith("and "));

      expect(boards).toEqual(["KIM-1", "AIM-65", "MicroProfessor"]);
      for (const board of boards) expect(said("src/app/systems/trainer-boards/page.tsx")).toContain(board);
      expect(said("src/app/systems/trainer-boards/page.tsx")).not.toMatch(/BitStack|DigiTrainer|DigiMind/);
    });
  });

  /*
   * A page that reads the address is exported as its Suspense fallback alone.
   * With `fallback={null}` that was an empty document until the script ran.
   */
  it("gives every route something to show while its page is not there yet", () => {
    expect(ROUTE_FILES.filter((file) => source(file).includes("fallback={null}"))).toEqual([]);
  });

  /*
   * Root pages are pink and the pages under them amber (CLAUDE.md, "Page Title
   * Colors"). The hub pages were all pink, so Computers looked like a root.
   */
  it("titles a hub page by its depth: pink at the root, amber below it", () => {
    const hubs = ROUTE_FILES.filter((file) => source(file).includes("<PlaceholderPage"));
    const colored = hubs.map((file) => {
      const depth = file.split("/").length - 3; // src/app/<a>/page.tsx is 1
      return [file, /titleColor="(\w+)"/.exec(source(file))?.[1] ?? "pink", depth === 1 ? "pink" : "amber"];
    });

    expect(hubs.length).toBeGreaterThanOrEqual(9);
    expect(colored.filter(([, has, wants]) => has !== wants).map(([file, has]) => `${file}: ${has}`)).toEqual([]);
  });

  /*
   * Every route wrote " - RetroStack" at the end of its own title, 55 times,
   * in more than one pattern. The root layout's template adds it now, so a
   * route that still writes it would show it twice.
   */
  it("leaves the site's name to the root layout's template", () => {
    expect(TITLE_TEMPLATE).toBe("%s - RetroStack");
    const repeating = ROUTE_FILES.filter((file) => typeof load(file).metadata?.title === "string" && /RetroStack/.test(load(file).metadata!.title as string));
    expect(repeating).toEqual([]);
    // In the layout itself: a template, and the title of the page that has none of its own.
    expect(readFileSync(path.join(root, "src/app/layout.tsx"), "utf8")).toContain("title: { default: title, template: TITLE_TEMPLATE }");
  });

  it("keeps the developer pages' own title, outside the template", () => {
    for (const file of ROUTE_FILES.filter((entry) => entry.startsWith("src/app/dev/"))) {
      expect(tabTitle(load(file).metadata?.title)).toMatch(/ \| RetroStack Dev$/);
    }
  });

  // "Edit Character Set" and "Edit - Binary ROM Editor": a page inside a tool now names the tool after itself, everywhere.
  it("titles a page inside a tool after the page, then the tool", () => {
    const TOOLS: Record<string, string> = {
      "character-rom-editor": "Character ROM Editor",
      "binary-rom-editor": "Binary ROM Editor",
      "chiptune-studio": "Chiptune Studio",
      schematics: "KiCad Viewer",
      logic: "Logic Simulator",
    };
    const inside = ROUTE_FILES.flatMap((file) => {
      const [, tool, rest] = /^src\/app\/tools\/([^/]+)\/(.+)\/page\.tsx$/.exec(file) ?? [];
      return tool && rest && TOOLS[tool] && load(file).metadata ? [[file, load(file).metadata!.title as string, TOOLS[tool]] as const] : [];
    });

    expect(inside.length).toBeGreaterThan(20);
    expect(inside.filter(([, title, tool]) => !title.endsWith(` - ${tool}`) || title === ` - ${tool}`).map(([file]) => file)).toEqual([]);
  });

  it("gives each route a distinct title", () => {
    const titles = ROUTE_FILES.map((file) => tabTitle(load(file).metadata?.title)).filter(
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

    expect(tabTitle(metadata.title)).toMatch(/\S - Component Catalog - RetroStack$/);
    expect(typeof metadata.description).toBe("string");
  });

  it("falls back to a generic title for a slug the catalog does not have", async () => {
    const route = load(FILE);
    const generateMetadata = route.generateMetadata as (args: {
      params: Promise<{ slug: string }>;
    }) => Promise<Metadata>;

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "not-a-part" }) });

    expect(tabTitle(metadata.title)).toBe("Component - Component Catalog - RetroStack");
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
      expect(tabTitle(metadata.title)).toMatch(/\S - KiCad Viewer - RetroStack$/);
      // A board is described as one; a keyboard matrix without a PCB would not be.
      expect(metadata.description).toMatch(project.stats.footprints ? /schematic and PCB/ : /^The schematic of/);
    }
    const titles = pages.map(({ metadata }) => metadata.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("falls back to a generic title for an id the index does not have", async () => {
    const generateMetadata = load(FILE).generateMetadata as ProjectMetadata;
    const metadata = await generateMetadata({ params: Promise.resolve({ projectId: "not-a-project" }) });
    expect(tabTitle(metadata.title)).toBe("KiCad Project - KiCad Viewer - RetroStack");
  });
});
