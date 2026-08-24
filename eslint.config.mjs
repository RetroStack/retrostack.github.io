import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Layering rules.
 *
 * The repo is five tool folders (`src/tools/<tool>/`) over shared
 * infrastructure (`src/core/`), plus non-tool page code (`src/home/`,
 * `src/dev/`, `src/resources/`). Two invariants keep that honest:
 *
 *   1. Nothing outside `src/tools/` imports from a tool - not core, not the
 *      home, dev or resources pages. Shared code that knows about one tool
 *      is not shared code.
 *   2. No tool imports another tool. Anything two tools need belongs in core.
 *
 * Both held only by convention until the cleanup stacks, which is how
 * `core/editor/` ended up with a single consumer and `rom-export` ended up
 * reaching into another tool's view-private directory. The violation count
 * is zero, so the rules are `error` and gate the commit hook and CI.
 *
 * Two documented exceptions remain, each carrying an inline
 * `eslint-disable-next-line no-restricted-syntax`: the binary editor's lazy
 * `import()` of the character editor's storage in `hooks/useBinaryLibrary.ts`
 * and `lib/integration/characterRomAdapter.ts`. They are load-bearing under
 * `error` and are tracked in docs/follow-ups.md.
 *
 * Known blind spot: `no-restricted-imports` only visits ImportDeclaration,
 * ExportNamedDeclaration, ExportAllDeclaration and TSImportEqualsDeclaration.
 * It does NOT see dynamic `import()`. The `no-restricted-syntax` rule below
 * covers that; both are needed.
 */
const TOOLS = ["character-editor", "binary-editor", "ide", "gal", "logic"];

const CORE_MSG =
  "src/core/ must not import from src/tools/. Core is shared infrastructure; " +
  "move the tool-specific piece into the tool, or promote the shared piece into core.";

const toolMsg = (tool) =>
  `src/tools/${tool}/ must not import from another tool. Anything two tools need belongs in src/core/.`;

const toolPatterns = (tool) => {
  const others = TOOLS.filter((t) => t !== tool);
  return {
    files: [`src/tools/${tool}/**/*.ts`, `src/tools/${tool}/**/*.tsx`],
    group: others.flatMap((o) => [`@/tools/${o}`, `@/tools/${o}/**`]),
    selector: `ImportExpression[source.value=/^@\\u002Ftools\\u002F(${others.join("|")})\\u002F/]`,
  };
};

/**
 * Worker-bundle guard for the assembly IDE.
 *
 * `src/tools/ide/lib/{core,cpu,types}` is imported by the emulator's Web
 * Worker, so a React import or a main-thread module there pulls the whole
 * render tree into the worker bundle. Flat config replaces a rule's options per
 * file rather than merging them, so this block restates the cross-tool patterns
 * from `toolPatterns("ide")` next to its own restrictions instead of relying on
 * the generic layering block above it.
 */
const WORKER_MSG = "src/tools/ide/lib/core, lib/cpu and lib/types ship in the worker bundle — keep them React-free.";
const workerGuard = () => {
  const ide = toolPatterns("ide");
  return {
    files: ["src/tools/ide/lib/core/**/*.ts", "src/tools/ide/lib/cpu/**/*.ts", "src/tools/ide/lib/types/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "react", message: WORKER_MSG },
            { name: "react-dom", message: WORKER_MSG },
          ],
          patterns: [
            { group: ide.group, message: toolMsg("ide") },
            {
              group: ["@/tools/ide/components/*", "@/tools/ide/store/*", "@/app/*"],
              message: "src/tools/ide/lib/core must not depend on main-thread UI modules.",
            },
          ],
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


const NON_TOOL_MSG =
  "Page code outside src/tools/ must not import from src/tools/. " +
  "Promote the shared piece into src/core/ instead.";

const layering = [
  {
    files: ["src/core/**/*.ts", "src/core/**/*.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/tools/*", "@/tools/**"], message: CORE_MSG }] }],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression[source.value=/^@\\u002Ftools\\u002F/]", message: CORE_MSG },
      ],
    },
  },
  {
    // Non-tool page code: the home page, dev showcases and the resources
    // section. Without this block a new top-level folder escapes the
    // layering rules entirely.
    files: ["src/home/**/*.ts", "src/home/**/*.tsx", "src/dev/**/*.ts", "src/dev/**/*.tsx", "src/resources/**/*.ts", "src/resources/**/*.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/tools/*", "@/tools/**"], message: NON_TOOL_MSG }] }],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression[source.value=/^@\\u002Ftools\\u002F/]", message: NON_TOOL_MSG },
      ],
    },
  },
  ...TOOLS.map((tool) => {
    const { files, group, selector } = toolPatterns(tool);
    return {
      files,
      rules: {
        "no-restricted-imports": ["error", { patterns: [{ group, message: toolMsg(tool) }] }],
        "no-restricted-syntax": ["error", { selector, message: toolMsg(tool) }],
      },
    };
  }),
  workerGuard(),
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
    plugins: {
      retrostack: {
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
        },
      },
    },
    rules: { "retrostack/no-parent-imports": "warn" },
  },
  {
    // A tool's views/<view>/components/ is private to that view. Route files and
    // any other tool must go through the tool's own components/ or through core.
    files: ["src/app/**/*.ts", "src/app/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/tools/*/views/*/components/**"],
              message: "views/<view>/components/ is private to that view. Import the tool's own components/ instead.",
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
  ]),
  ...layering,
]);

export default eslintConfig;
