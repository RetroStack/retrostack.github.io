import { readdirSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Layering rules.
 *
 * The repo is one folder per tool (`src/tools/<tool>/`) over shared
 * infrastructure (`src/core/`), plus non-tool page code (`src/home/`,
 * `src/dev/`, `src/resources/`, `src/systems/`) and the site's own frame
 * (`src/layout/`). Three invariants keep that honest:
 *
 *   1. Nothing outside `src/tools/` imports from a tool - not core, not the
 *      layout, not the home, dev, resources or system pages. Shared code that
 *      knows about one tool is not shared code.
 *   2. No tool imports another tool. Anything two tools need belongs in core.
 *   3. A tool takes from the resources section only what is in a `lib/`
 *      folder there: data and pure functions, not its pages or components.
 *
 * Both held only by convention until the cleanup stacks, which is how
 * `core/editor/` ended up with a single consumer and `rom-export` ended up
 * reaching into another tool's view-private directory. The violation count
 * is zero, so the rules are `error` and gate the commit hook and CI.
 *
 * One documented exception remains, and it is suppressed in two places: the
 * binary editor's lazy `import()` of the character editor's storage in
 * `lib/integration/characterRomAdapter.ts` (`no-restricted-syntax`), and the test that
 * exercises that pairing, `lib/integration/__tests__/characterRomListing.test.ts`
 * (`no-restricted-imports`). Both are load-bearing under `error` and are
 * listed in docs/follow-ups.md, section 2.
 *
 * Known blind spot: `no-restricted-imports` only visits ImportDeclaration,
 * ExportNamedDeclaration, ExportAllDeclaration and TSImportEqualsDeclaration.
 * It does NOT see dynamic `import()`. The `no-restricted-syntax` rule below
 * covers that; both are needed.
 */
/*
 * The tools, read from the tree. A list written out here went stale twice: the
 * Files browser and the Substitution Finder were never added to it, so neither
 * was held to rule 2. Folders only; a macOS `.DS_Store` sits beside them.
 */
const TOOLS = readdirSync(new URL("./src/tools", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const CORE_MSG =
  "src/core/ must not import from src/tools/. Core is shared infrastructure; " +
  "move the tool-specific piece into the tool, or promote the shared piece into core.";

const toolMsg = (tool) =>
  `src/tools/${tool}/ must not import from another tool. Anything two tools need belongs in src/core/.`;

const RESOURCES_MSG =
  "A tool may import from src/resources/ only what is under a lib/ folder there. " +
  "Its pages and components belong to the resources section; move a shared piece into src/core/.";

/** `@/resources/<section>/<anything but lib>`, and a bare `@/resources/<section>`. */
const RESOURCES_NOT_LIB = "^@/resources/[^/]+(/(?!lib/)|$)";

/**
 * What a tool may not import, as both rules want it: `patterns` for
 * `no-restricted-imports`, `selectors` for the dynamic `import()` that rule
 * does not see.
 */
const toolPatterns = (tool) => {
  const others = TOOLS.filter((t) => t !== tool);
  return {
    files: [`src/tools/${tool}/**/*.ts`, `src/tools/${tool}/**/*.tsx`],
    patterns: [
      { group: others.flatMap((o) => [`@/tools/${o}`, `@/tools/${o}/**`]), message: toolMsg(tool) },
      { regex: RESOURCES_NOT_LIB, message: RESOURCES_MSG },
    ],
    selectors: [
      { selector: `ImportExpression[source.value=/^@\\u002Ftools\\u002F(${others.join("|")})\\u002F/]`, message: toolMsg(tool) },
      { selector: "ImportExpression[source.value=/^@\\u002Fresources\\u002F[^\\u002F]+(\\u002F(?!lib\\u002F)|$)/]", message: RESOURCES_MSG },
    ],
  };
};

/**
 * Worker-bundle guard.
 *
 * Some trees are imported by a Web Worker, so a React import or a main-thread
 * module there pulls the whole render tree into the worker bundle. Flat config
 * replaces a rule's options per file rather than merging them, so each block
 * restates the cross-tool patterns from `toolPatterns(tool)` next to its own
 * restrictions instead of relying on the generic layering block above it. Only
 * `no-restricted-imports` needs restating — `no-restricted-syntax` and
 * `retrostack/no-parent-imports` are different rules and still apply.
 *
 * @param tool - Tool id, used to restate the cross-tool import ban. Omitted
 *   for a worker in src/core/, which restates core's ban on src/tools/.
 * @param files - Globs for the tree that ships in the worker.
 * @param mainThreadGroups - Import groups that only exist on the main thread.
 * @param message - What to tell someone who imports React into it.
 */
const workerGuard = ({ tool, files, mainThreadGroups, message }) => {
  const layers = tool ? toolPatterns(tool).patterns : [{ group: ["@/tools/*", "@/tools/**"], message: CORE_MSG }];
  return {
    files,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "react", message },
            { name: "react-dom", message },
          ],
          patterns: [...layers, { group: mainThreadGroups, message }],
        },
      ],
      "no-restricted-globals": [
        "error",
        { name: "window", message: "Not available in a Web Worker." },
        { name: "document", message: "Not available in a Web Worker." },
        { name: "localStorage", message: "Not available in a Web Worker." },
      ],
    },
  };
};

const IDE_WORKER_MSG =
  "src/tools/ide/lib/core, lib/cpu and lib/types, with lib/hex.ts and lib/parse-num.ts which they import, " +
  "ship in the worker bundle — keep them React-free.";

const CHIPTUNE_AUDIO_MSG =
  "src/tools/chiptune/lib/audio, lib/model, lib/theory, lib/types.ts and worker/ ship in the render worker — keep them React- and DOM-free. " +
  "They must also stay deterministic: the same song has to render identically in playback and in export.";


const SCHEMATICS_WORKER_MSG =
  "src/tools/schematics/lib/kicad, lib/annotations, lib/scope and worker/ run in the import worker and in the " +
  "Node importer (scripts/schematics), which also runs lib/render apart from its canvas renderer — keep them React- and DOM-free.";

const CORE_WORKER_MSG =
  "src/core/lib/audio and the core modules the tools' workers import (checksum, encoding/base64, errors, inflateCapped, " +
  "types/metadata) ship in worker bundles — keep them React- and DOM-free.";

const ASSISTANT_WORKER_MSG =
  "src/core/agent/assistant/worker/ and the modules it loads (lib/models, lib/pinnedModels, lib/protocol) run in the " +
  "assistant's model worker — keep them React- and DOM-free.";

const CORE_LAYOUT_MSG =
  "src/layout/ is the site's frame and is built from core/, not the other way round. Only core/editor/layout and core/library/layout, which compose whole pages, import it.";
const NON_TOOL_MSG =
  "Page code outside src/tools/ must not import from src/tools/. " +
  "Promote the shared piece into src/core/ instead.";

/**
 * Local rules, one plugin object: flat config refuses a second definition of
 * the `retrostack` namespace unless it is the same object, so every block
 * that enables one of these rules references this.
 */
const retrostack = {
  rules: {
    "no-parent-imports": {
      meta: {
        type: "suggestion",
        docs: { description: "Disallow ../ import specifiers; import via the @/ alias instead" },
        schema: [],
      },
      create(context) {
        const report = (node, value) => {
          if (typeof value === "string" && value.startsWith("..")) {
            context.report({
              node,
              message: "Import via the @/ alias - parent-relative paths break when folders move.",
            });
          }
        };
        return {
          ImportDeclaration: (n) => report(n.source, n.source.value),
          ExportNamedDeclaration: (n) => n.source && report(n.source, n.source.value),
          ExportAllDeclaration: (n) => report(n.source, n.source.value),
          ImportExpression: (n) => n.source.type === "Literal" && report(n.source, n.source.value),
          TSImportType: (n) => {
            const lit = n.argument?.literal ?? n.argument;
            if (lit?.type === "Literal") report(lit, lit.value);
          },
        };
      },
    },
    "no-nested-relative-imports": {
      meta: {
        type: "suggestion",
        docs: { description: "Disallow ./folder/name import specifiers; ./name is for the same directory only" },
        schema: [],
      },
      create(context) {
        const report = (node, value) => {
          if (typeof value === "string" && /^\.\/[^/]+\//.test(value)) {
            context.report({
              node,
              message: "Import via the @/ alias - ./name is for the same directory, not for a folder below it.",
            });
          }
        };
        return {
          ImportDeclaration: (n) => report(n.source, n.source.value),
          ExportNamedDeclaration: (n) => n.source && report(n.source, n.source.value),
          ExportAllDeclaration: (n) => report(n.source, n.source.value),
          ImportExpression: (n) => n.source.type === "Literal" && report(n.source, n.source.value),
          TSImportType: (n) => {
            const lit = n.argument?.literal ?? n.argument;
            if (lit?.type === "Literal") report(lit, lit.value);
          },
        };
      },
    },
    "no-model-context": {
      meta: {
        type: "problem",
        docs: { description: "Reach WebMCP's modelContext only through src/core/agent/lib/webmcp.ts" },
        schema: [],
      },
      create(context) {
        const message =
          "Register agent tools with useAgentTools. Only src/core/agent/lib/webmcp.ts talks to WebMCP's modelContext, " +
          "so every call is validated, queued and confirmed.";
        const named = (node) =>
          (node.type === "Identifier" && node.name === "modelContext") ||
          (node.type === "Literal" && node.value === "modelContext");
        return {
          MemberExpression: (n) => {
            if (n.computed ? n.property.type === "Literal" && named(n.property) : named(n.property)) {
              context.report({ node: n.property, message });
            }
          },
          // const { modelContext } = document
          "ObjectPattern > Property": (n) => !n.computed && named(n.key) && context.report({ node: n.key, message }),
        };
      },
    },
    "no-html-sinks": {
      meta: {
        type: "problem",
        docs: { description: "Disallow sinks that turn a string into markup or code" },
        schema: [],
      },
      create(context) {
        const report = (node, what) =>
          context.report({
            node,
            message:
              `${what} turns a string into markup or code, and the page's CSP allows inline script, ` +
              "so one reachable sink is script injection over everything stored locally. Build DOM nodes or JSX instead.",
          });
        const HTML_PROPERTIES = new Set(["innerHTML", "outerHTML", "srcdoc"]);
        const nameOf = (member) =>
          member.computed
            ? member.property.type === "Literal"
              ? member.property.value
              : null
            : member.property.name;
        return {
          AssignmentExpression: (n) => {
            if (n.left.type !== "MemberExpression") return;
            const name = nameOf(n.left);
            if (HTML_PROPERTIES.has(name)) report(n.left.property, `Assigning ${name}`);
          },
          CallExpression: (n) => {
            if (n.callee.type !== "MemberExpression") return;
            const name = nameOf(n.callee);
            if (name === "insertAdjacentHTML") report(n.callee.property, "insertAdjacentHTML");
            const onDocument = n.callee.object.type === "Identifier" && n.callee.object.name === "document";
            if (onDocument && (name === "write" || name === "writeln")) {
              report(n.callee.property, `document.${name}`);
            }
          },
          NewExpression: (n) => {
            if (n.callee.type === "Identifier" && n.callee.name === "Function") report(n, "new Function");
          },
          JSXAttribute: (n) => {
            if (n.name.type === "JSXIdentifier" && n.name.name === "srcDoc") report(n.name, "srcDoc");
          },
        };
      },
    },
    "webllm-in-worker": {
      meta: {
        type: "problem",
        docs: { description: "Import WebLLM only in the assistant's model worker" },
        schema: [],
      },
      create(context) {
        const message =
          "WebLLM is several megabytes and runs the model on the GPU: only src/core/agent/assistant/worker/llm.worker.ts " +
          "imports it. The page talks to it through LlmClient.";
        const report = (node, value) =>
          typeof value === "string" &&
          (value === "@mlc-ai/web-llm" || value.startsWith("@mlc-ai/web-llm/")) &&
          context.report({ node, message });
        return {
          ImportDeclaration: (n) => report(n.source, n.source.value),
          ExportNamedDeclaration: (n) => n.source && report(n.source, n.source.value),
          ExportAllDeclaration: (n) => report(n.source, n.source.value),
          ImportExpression: (n) => n.source.type === "Literal" && report(n.source, n.source.value),
        };
      },
    },
  },
};

const layering = [
  {
    files: ["src/core/**/*.ts", "src/core/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/tools/*", "@/tools/**"], message: CORE_MSG },
            { group: ["@/layout/*", "@/layout/**"], message: CORE_LAYOUT_MSG },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression[source.value=/^@\\u002Ftools\\u002F/]", message: CORE_MSG },
      ],
    },
  },
  {
    // The two folders in core that compose whole pages put them inside the
    // site's frame, so they import it. Flat config replaces
    // no-restricted-imports per file, so the ban on tools is restated here.
    files: ["src/core/editor/layout/**/*.{ts,tsx}", "src/core/library/layout/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/tools/*", "@/tools/**"], message: CORE_MSG }] }],
    },
  },
  {
    // Non-tool code: the site's frame, the home page, dev showcases, the
    // resources section and the system pages. Without this block a new
    // top-level folder escapes the layering rules entirely, as src/layout did.
    files: [
      "src/layout/**/*.ts",
      "src/layout/**/*.tsx",
      "src/home/**/*.ts",
      "src/home/**/*.tsx",
      "src/dev/**/*.ts",
      "src/dev/**/*.tsx",
      "src/resources/**/*.ts",
      "src/resources/**/*.tsx",
      "src/systems/**/*.ts",
      "src/systems/**/*.tsx",
    ],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/tools/*", "@/tools/**"], message: NON_TOOL_MSG }] }],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression[source.value=/^@\\u002Ftools\\u002F/]", message: NON_TOOL_MSG },
      ],
    },
  },
  ...TOOLS.map((tool) => {
    const { files, patterns, selectors } = toolPatterns(tool);
    return {
      files,
      rules: {
        "no-restricted-imports": ["error", { patterns }],
        "no-restricted-syntax": ["error", ...selectors],
      },
    };
  }),
  workerGuard({
    tool: "ide",
    files: [
      "src/tools/ide/lib/core/**/*.ts",
      "src/tools/ide/lib/cpu/**/*.ts",
      "src/tools/ide/lib/types/**/*.ts",
      "src/tools/ide/lib/hex.ts",
      "src/tools/ide/lib/parse-num.ts",
    ],
    mainThreadGroups: ["@/tools/ide/components/*", "@/tools/ide/store/*", "@/app/*"],
    message: IDE_WORKER_MSG,
  }),
  workerGuard({
    tool: "chiptune",
    files: [
      "src/tools/chiptune/lib/audio/**/*.ts",
      "src/tools/chiptune/lib/model/**/*.ts",
      "src/tools/chiptune/lib/theory/**/*.ts",
      "src/tools/chiptune/lib/types.ts",
      "src/tools/chiptune/worker/**/*.ts",
    ],
    mainThreadGroups: [
      "@/tools/chiptune/components/*",
      "@/tools/chiptune/views/*",
      "@/tools/chiptune/hooks/*",
      "@/app/*",
    ],
    message: CHIPTUNE_AUDIO_MSG,
  }),
  {
    ...workerGuard({
      tool: "schematics",
      files: [
        "src/tools/schematics/lib/kicad/**/*.ts",
        "src/tools/schematics/lib/annotations/**/*.ts",
        "src/tools/schematics/lib/scope/**/*.ts",
        "src/tools/schematics/lib/render/**/*.ts",
        "src/tools/schematics/worker/**/*.ts",
      ],
      mainThreadGroups: [
        "@/tools/schematics/components/**",
        "@/tools/schematics/hooks/**",
        "@/tools/schematics/views/**",
        "@/app/**",
      ],
      message: SCHEMATICS_WORKER_MSG,
    }),
    // Suites may reach for the viewer to check what an import produces. The
    // canvas renderer is the one part of lib/render that draws to a canvas in
    // the page; the rest builds display lists, which Node runs too.
    ignores: ["src/tools/schematics/**/__tests__/**", "src/tools/schematics/lib/render/core/canvasRenderer.ts"],
  },
  {
    // What the tools' workers reach in core. A guard on the worker's own
    // folders stops at the tool's edge; a React or DOM import here would pass
    // it and break the worker that loads this.
    ...workerGuard({
      files: [
        "src/core/lib/audio/**/*.ts",
        "src/core/lib/checksum.ts",
        "src/core/lib/encoding/base64.ts",
        "src/core/lib/errors.ts",
        "src/core/lib/inflateCapped.ts",
        "src/core/lib/types/metadata.ts",
      ],
      mainThreadGroups: ["@/core/components/**", "@/core/hooks/**", "@/core/editor/**", "@/core/library/**", "@/layout/**", "@/app/**"],
      message: CORE_WORKER_MSG,
    }),
    ignores: ["src/core/**/__tests__/**"],
  },
  workerGuard({
    files: [
      "src/core/agent/assistant/worker/**/*.ts",
      "src/core/agent/assistant/lib/models.ts",
      "src/core/agent/assistant/lib/pinnedModels.ts",
      "src/core/agent/assistant/lib/protocol.ts",
    ],
    mainThreadGroups: ["@/core/components/**", "@/core/hooks/**", "@/core/agent/components/**", "@/core/agent/hooks/**", "@/app/**"],
    message: ASSISTANT_WORKER_MSG,
  }),
  {
    // WebLLM stays out of every page chunk: the worker is the one module that
    // loads it, so the main thread never pays for it before it is used.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/core/agent/assistant/worker/llm.worker.ts"],
    plugins: { retrostack },
    rules: { "retrostack/webllm-in-worker": "error" },
  },
  {
    // Product code reports through the logger (src/core/lib/log.ts), which
    // prefixes its scope and keeps debug lines behind ?debug=<scope>. A bare
    // console.log ships to every visitor: one ran on each page load, from the
    // service worker's registration. A warning or an error may still be
    // written directly. The rule is scoped to src, so scripts, specs and the
    // config files, whose output the console is, are not reached by it.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/**/__tests__/**", "src/core/lib/log.ts"],
    rules: { "no-console": ["error", { allow: ["warn", "error"] }] },
  },
  {
    // Cross-directory imports go through `@/`; same-directory `./name` is fine.
    // `../` is the form that silently breaks when a folder moves, so it warns.
    // Co-located `__tests__/` files are exempt: their `../subject` import moves
    // with the module. This is a tiny inline rule because the check is on the
    // literal specifier (no resolution - the import plugin's
    // no-relative-parent-imports resolves `@/` and flags it too), and because
    // flat config replaces no-restricted-imports options per file, which would
    // force a `../` pattern into every layering block above.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/**/__tests__/**"],
    plugins: { retrostack },
    rules: { "retrostack/no-parent-imports": "error" },
  },
  {
    // The scripts and the Playwright specs import src through `@/` as src
    // does: tsx, Jest and Playwright all resolve it. A parent-relative path
    // into src breaks when either end moves. Paths inside scripts/ and e2e/
    // have no alias to use, so those stay relative.
    files: ["scripts/**/*.ts", "e2e/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(\\.\\./)+src/",
              message: "Import src through the @/ alias - parent-relative paths break when folders move.",
            },
          ],
        },
      ],
    },
  },
  {
    // `./name` is allowed within one directory; `./folder/name` reaches below
    // it and is the same habit `../` is, in the other direction. The imported
    // IDE keeps its own structure and is left out, as are co-located tests.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/**/__tests__/**", "src/tools/ide/**"],
    plugins: { retrostack },
    rules: { "retrostack/no-nested-relative-imports": "warn" },
  },
  {
    // WebMCP is reached through one adapter, so no page can register a tool
    // that skips the registry's validation, queue and confirmation. The rule
    // sees `.modelContext`, `["modelContext"]` and destructuring; a key held in
    // a variable gets past it, and is left to review.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/core/agent/lib/webmcp.ts"],
    plugins: { retrostack },
    rules: { "retrostack/no-model-context": "error" },
  },
  {
    // script-src allows 'unsafe-inline' (the static export needs it), so any
    // sink that turns a string into markup is script injection over the user's
    // locally stored work. Production code has exactly one, a static install
    // hook in src/app/layout.tsx, and these rules keep it that way. Tests build
    // fixtures however they like.
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/**/__tests__/**"],
    plugins: { retrostack },
    rules: { "retrostack/no-html-sinks": "error", "react/no-danger": "error" },
  },
  {
    // A tool's views/<view>/components/ and views/<view>/modals/ are private to
    // that view. Route files and any other tool must go through the tool's own
    // components/ or through core.
    files: ["src/app/**/*.ts", "src/app/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/tools/*/views/*/components/**", "@/tools/*/views/*/modals/**"],
              message: "views/<view>/components/ and views/<view>/modals/ are private to that view. Import the tool's own components/ instead.",
            },
          ],
        },
      ],
    },
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local test and coverage artifacts (all gitignored). Without these,
    // `npm run lint` after a coverage or Playwright run walks istanbul's
    // vendored report scripts and the HTML reports.
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "playwright/.cache/**",
    ".tree/**",
    // Parked reference corpora for the imported tools (gitignored, multi-GB,
    // carries its own throwaway scripts) and the staged Monaco bundle.
    "research/**",
    "public/monaco/**",
    // Importer caches: pinned KiCad sources and font sources (gitignored).
    ".cache/**",
  ]),
  ...layering,
  {
    // A suppression that suppresses nothing is a claim about the code that
    // stopped being true. It fails the lint rather than staying behind.
    linterOptions: { reportUnusedDisableDirectives: "error" },
  },
]);

export default eslintConfig;
