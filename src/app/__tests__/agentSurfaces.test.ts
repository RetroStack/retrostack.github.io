/**
 * Every tool, with every feature, serves AI agents. This keeps it so.
 *
 * It walks the route tree rather than a list, so a new tool page is held to
 * the rule the day it is added, and loads every tool's agent surfaces
 * (every `specs.ts` under `src/tools/<tool>/lib/agent/`) and the coverage
 * maps beside them (`coverage.ts`). A folder that holds several nav tools,
 * as the IDE's does, keeps one `specs.ts` per nav tool. For each served route it checks the rules in
 * CLAUDE.md's "Agent interface" section: names, descriptions, schemas,
 * confirmations, coverage and a contract test. It runs in CI and in the
 * commit gate.
 */

import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { estimateTokens, ROUTER_BUDGET_TOKENS, systemPrompt } from "@/core/agent/assistant/lib/prompt";
import { checkCoverage, type AgentCoverage, type AgentSurfaces } from "@/core/agent/lib/coverage";
import { checkSchema } from "@/core/agent/lib/schema";
import { SITE_PREFIX, SITE_TOOLS } from "@/core/agent/lib/siteTools";
import { checkToolName, firstSentence, MAX_FIRST_SENTENCE_LENGTH, type AgentToolSpec } from "@/core/agent/lib/types";
import { NAV_ITEMS } from "@/core/lib/constants";

const root = process.cwd();

const TOOL_ROUTES = globSync("src/app/tools/**/page.tsx", { cwd: root })
  .map((file) => `/${path.dirname(path.relative("src/app", file)).split(path.sep).join("/")}`)
  .filter((route) => route !== "/tools")
  .sort();

function load(file: string): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the whole point is to walk a directory at runtime
  return require(path.join(root, file)) as Record<string, unknown>;
}

const isSpec = (value: unknown): value is AgentToolSpec =>
  typeof value === "object" && value !== null && "name" in value && "inputSchema" in value && "effect" in value;

interface ToolAgentModules {
  tool: string;
  surfaces: AgentSurfaces;
  /** Where the coverage maps should be, and whether they are. */
  coverageFile: string;
  hasCoverage: boolean;
  coverage: Readonly<Record<string, Readonly<Record<string, AgentCoverage<string>>>>>;
}

const TOOLS: ToolAgentModules[] = globSync("src/tools/*/lib/agent/**/specs.ts", { cwd: root })
  .sort()
  .map((file) => {
    const specsModule = load(file);
    const coverageFile = path.join(path.dirname(file), "coverage.ts");
    const hasCoverage = globSync(coverageFile, { cwd: root }).length > 0;
    const coverageModule = hasCoverage ? load(coverageFile) : {};
    return {
      tool: path.dirname(path.relative("src/tools", file)).replace("/lib/agent", ""),
      surfaces: (specsModule.AGENT_SURFACES ?? {}) as AgentSurfaces,
      coverageFile,
      hasCoverage,
      coverage: (coverageModule.AGENT_COVERAGE ?? {}) as ToolAgentModules["coverage"],
    };
  });

/**
 * Every spec a tool declares, with the module that declares it: whatever any
 * module under its `lib/agent/` exports, not only the ones named `specs.ts`.
 * A page-to-page tool sits in a `navigation.ts`, for one.
 */
const DECLARED = globSync("src/tools/*/lib/agent/**/*.ts", { cwd: root })
  .filter((file) => !file.includes("__tests__"))
  .sort()
  .flatMap((file) =>
    Object.values(load(file))
      .filter(isSpec)
      .map((spec) => ({ file, spec })),
  );

const SURFACES = TOOLS.flatMap(({ tool, surfaces }) => Object.entries(surfaces).map(([route, specs]) => ({ tool, route, specs })));
const SERVED_ROUTES = SURFACES.map((surface) => surface.route).sort();

/** The nav tool a route belongs to: the one whose href is the longest prefix of it. */
const NAV_TOOLS = (NAV_ITEMS.find((item) => item.href === "/tools")?.children ?? []).filter((child) => child.enabled);
function navToolFor(route: string) {
  return NAV_TOOLS.filter((child) => route === child.href || route.startsWith(`${child.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
}

/** The surface each contract test runs: what its `runAgentContracts({ surface: "…" })` call names. */
const CONTRACT_SURFACES = globSync("src/tools/**/__tests__/**/*.test.tsx", { cwd: root }).flatMap((file) =>
  [...readFileSync(path.join(root, file), "utf8").matchAll(/runAgentContracts\(\{\s*surface: "([^"]+)"/g)].map((match) => match[1]),
);

describe("agent surfaces", () => {
  it("serve every tool route, and nothing else", () => {
    expect(TOOL_ROUTES.filter((route) => !SERVED_ROUTES.includes(route))).toEqual([]);
    expect(SERVED_ROUTES.filter((route) => !TOOL_ROUTES.includes(route))).toEqual([]);
    expect(new Set(SERVED_ROUTES).size).toBe(SERVED_ROUTES.length);
  });

  it("belong to a tool in the navigation that has an agent prefix", () => {
    expect(SURFACES.filter(({ route }) => !navToolFor(route)?.agentPrefix).map(({ route }) => route)).toEqual([]);
  });

  it("name every tool <prefix>_<verb>_<noun> with their tool's prefix, once per page", () => {
    const problems = SURFACES.flatMap(({ route, specs }) => {
      const prefix = navToolFor(route)?.agentPrefix ?? "";
      const names = specs.map((spec) => spec.name);
      const duplicates = names.filter((name, index) => names.indexOf(name) !== index).map((name) => `${route}: "${name}" twice`);
      return [...duplicates, ...specs.flatMap((spec) => checkToolName(spec.name, prefix).map((problem) => `${route}: ${problem}`))];
    });
    expect(problems).toEqual([]);
    expect(SURFACES.flatMap(({ specs }) => specs.filter((spec) => spec.name.startsWith(`${SITE_PREFIX}_`)).map((spec) => spec.name))).toEqual([]);
  });

  it("use one spec for one name, wherever it is registered", () => {
    const byName = new Map<string, AgentToolSpec>();
    const clashes: string[] = [];
    for (const { route, specs } of SURFACES) {
      for (const spec of specs) {
        const seen = byName.get(spec.name);
        if (seen && seen !== spec) clashes.push(`${spec.name} differs on ${route}`);
        byName.set(spec.name, spec);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("open every description with a first sentence of at most 100 characters", () => {
    const long = SURFACES.flatMap(({ specs }) => specs)
      .map((spec) => [spec.name, firstSentence(spec.description)] as const)
      .filter(([, sentence]) => sentence.length > MAX_FIRST_SENTENCE_LENGTH || sentence.length === 0);
    expect(long).toEqual([]);
  });

  // What the assistant is shown of each tool is its first sentence, which a "." written as a token used to cut short.
  it("show the assistant whole first sentences for the tools that write a . as a token", () => {
    const sentenceOf = (name: string) => firstSentence(SURFACES.flatMap(({ specs }) => specs).find((spec) => spec.name === name)!.description);

    expect(sentenceOf("charrom_read_characters")).toBe("Read characters as rows of # and . for lit and dark pixels.");
    expect(sentenceOf("charrom_set_characters")).toBe("Draw characters by giving their rows of # and . in full.");
    // Its "." is followed by a capital and no full stop of its own, so the two halves read as one sentence: it is given one.
    expect(sentenceOf("charrom_preview_text")).toBe("Set text in the font and return it as rows of # and . as Text Preview shows it.");
    expect(sentenceOf("chiptune_write_notes")).toMatch(/"\." holds, "-" stops\.$/);
    expect(sentenceOf("chiptune_set_drums")).toMatch(/"\." for none, as the drum grid does\.$/);
    // None ends at a full stop with a space before it, which is where the cut fell.
    const cut = SURFACES.flatMap(({ specs }) => specs)
      .filter((spec) => /\s[.!?]$/.test(firstSentence(spec.description)) && firstSentence(spec.description) !== spec.description.trim())
      .map((spec) => spec.name);
    expect(cut).toEqual([]);
  });

  it("fit every page's tools, with the site's, in the assistant's system prompt", () => {
    // The assistant picks its next tool from one line per tool in a 4K context;
    // a page over the budget needs shorter first sentences or fewer tools.
    const over = SURFACES.map(({ route, specs }) => ({ route, tokens: estimateTokens(systemPrompt([...SITE_TOOLS, ...specs], route)) })).filter(
      ({ tokens }) => tokens > ROUTER_BUDGET_TOKENS,
    );
    expect(over).toEqual([]);
  });

  it("keep every input schema inside the subset both consumers accept", () => {
    const problems = SURFACES.flatMap(({ specs }) => specs).flatMap((spec) =>
      checkSchema(spec.inputSchema).map((error) => `${spec.name}${error.path}: ${error.message}`),
    );
    expect(problems).toEqual([]);
  });

  it("mark as untrusted the results that carry text the site did not write", () => {
    // Each of these hands back a name, a source or a converted listing that
    // came from the user, a file or a link. Without the flag a browser's
    // agent is told the text is the site's own.
    const echoing = [
      "binrom_save_document",
      "chiptune_save",
      "chiptune_import_song",
      "chiptune_get_issues",
      "chiptune_update_song",
      // The song's name, and a history label that quotes it: a song from a file or a link brings its own.
      "chiptune_set_song",
      // The name of the file that was opened, which for one named by its Files path is the stored file's.
      "ide_write_source",
      "gal_set_source",
      "gal_open_file",
      "gal_load_example",
      "asmconv_convert",
      "asmconv_swap",
      "files_create_folder",
      "files_rename_item",
      "files_set_flags",
    ];
    const specs = new Map(SURFACES.flatMap((surface) => surface.specs).map((spec) => [spec.name, spec]));
    expect(echoing.filter((name) => !specs.has(name))).toEqual([]);
    expect(echoing.filter((name) => specs.get(name)?.untrustedOutput !== true)).toEqual([]);
  });

  it("say for every tool whether its result carries text the site did not write", () => {
    // The flag was optional and 153 of 283 tools left it out, which read as
    // "no" whether or not anyone had looked. A browser's agent is told
    // nothing about such a result. Now each tool says, either way.
    const all = [...DECLARED.map(({ spec }) => spec), ...SURFACES.flatMap(({ specs }) => specs), ...SITE_TOOLS];
    const undeclared = new Set(all.filter((spec) => typeof spec.untrustedOutput !== "boolean").map((spec) => spec.name));
    expect([...undeclared]).toEqual([]);
    expect(new Set(all.map((spec) => spec.name)).size).toBeGreaterThan(250);
  });

  it("give every destructive tool the confirmation the user sees", () => {
    // The types already demand it; this catches a spec cast past them.
    const unconfirmed = SURFACES.flatMap(({ specs }) => specs).filter(
      (spec): boolean => spec.effect === "destructive" && typeof spec.confirm !== "function",
    );
    expect(unconfirmed.map((spec) => spec.name)).toEqual([]);
  });

  it("ask only where the class says something is lost", () => {
    // The registry asks for a destructive call and for nothing else: a
    // confirmation on any other class would be words nobody is ever shown.
    const neverAsked = SURFACES.flatMap(({ specs }) => specs).filter((spec) => spec.effect !== "destructive" && "confirm" in spec);
    expect(neverAsked.map((spec) => spec.name)).toEqual([]);
  });

  it("class a call that replaces a whole document with nothing but undo behind it as destructive", () => {
    // The GAL source, the IDE's program, a logic schematic and the
    // converter's source are stored as they change or not stored at all, so
    // the undo stack is the only way back - until the next reload. GAL called
    // these edits while the IDE and the Logic Simulator asked first.
    const replacing = [
      "gal_set_source",
      "gal_open_file",
      "gal_load_example",
      "ide_write_source",
      "ide_load_example",
      "ide_open_share_link",
      "logic_new_schematic",
      "logic_open_file",
      "asmconv_convert",
      "asmconv_load_example",
      "asmconv_swap",
    ];
    const specs = new Map(SURFACES.flatMap((surface) => surface.specs).map((spec) => [spec.name, spec]));
    expect(replacing.filter((name) => !specs.has(name))).toEqual([]);
    expect(replacing.filter((name) => specs.get(name)?.effect !== "destructive")).toEqual([]);
  });

  it("class a link that carries the document as an export of it", () => {
    // A share link is the document in a form that leaves the site, as a file
    // is. Two editors said so and the third called it a read.
    const sharing = ["binrom_share_document", "charrom_share_set", "chiptune_share_link"];
    const specs = new Map(SURFACES.flatMap((surface) => surface.specs).map((spec) => [spec.name, spec]));
    expect(sharing.filter((name) => !specs.has(name))).toEqual([]);
    expect(sharing.filter((name) => specs.get(name)?.effect !== "export")).toEqual([]);
  });

  it("publish every spec their tools declare", () => {
    // A spec that no surface lists is a tool nobody can call. Only the modules
    // named `specs.ts` used to be looked at, so the forty or so specs declared
    // elsewhere could have been left off every page unnoticed.
    const published = new Set(SURFACES.flatMap(({ specs }) => specs));
    const orphans = DECLARED.filter(({ spec }) => !published.has(spec)).map(({ file, spec }) => `${spec.name} (${file})`);
    expect(DECLARED.length).toBeGreaterThan(published.size / 2);
    expect(orphans).toEqual([]);
  });

  it("each keep their coverage maps beside their specs", () => {
    // A missing `coverage.ts` used to load as no maps at all, and no maps have
    // no problems: a tool with nothing mapped passed the check below.
    const missing = TOOLS.filter(({ hasCoverage }) => !hasCoverage).map(({ coverageFile }) => coverageFile);
    const empty = TOOLS.filter(({ hasCoverage, coverage }) => hasCoverage && Object.keys(coverage).length === 0).map(
      ({ coverageFile }) => `${coverageFile} exports no AGENT_COVERAGE maps`,
    );
    expect([...missing, ...empty]).toEqual([]);
  });

  it("map every catalogued feature to a tool their tool publishes, or say why not", () => {
    const problems = TOOLS.flatMap(({ tool, surfaces, coverage }) => {
      const published = new Set(Object.values(surfaces).flatMap((specs) => specs.map((spec) => spec.name)));
      return checkCoverage(coverage, published).map(({ catalogue, key, problem }) => `${tool} ${catalogue}.${key}: ${problem}`);
    });
    expect(problems).toEqual([]);
  });

  it("each have a contract test that runs their cases", () => {
    // Read from the call that runs the cases. This used to look for the
    // route's text anywhere in a file that ran some contract, so a route named
    // in a comment, or in a case's data, counted as tested.
    expect(SERVED_ROUTES.filter((route) => !CONTRACT_SURFACES.includes(route))).toEqual([]);
    // And the other way: a contract test for a page that is no longer served tests nothing.
    expect(CONTRACT_SURFACES.filter((route) => !SERVED_ROUTES.includes(route))).toEqual([]);
  });

  it("use every served tool's prefix", () => {
    const servedTools = new Set(SURFACES.map(({ route }) => navToolFor(route)?.agentPrefix));
    expect(NAV_TOOLS.filter((child) => !servedTools.has(child.agentPrefix)).map((child) => child.label)).toEqual([]);
  });
});
