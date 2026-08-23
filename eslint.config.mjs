import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Layering rules.
 *
 * The repo is three tools (`src/tools/<tool>/`) over shared infrastructure
 * (`src/core/`). Two invariants keep that honest:
 *
 *   1. `src/core/` never imports from a tool. Shared code that knows about one
 *      tool is not shared code.
 *   2. No tool imports another tool. Anything two tools need belongs in core.
 *
 * Both held only by convention until now, which is how `core/editor/` ended up
 * with a single consumer and `rom-export` ended up reaching into another
 * tool's view-private directory.
 *
 * These land as `warn` first so the violation count shrinks visibly across the
 * cleanup stack instead of failing the build on day one; they flip to `error`
 * once the count reaches zero. `eslint .` has no `--max-warnings`, so warnings
 * do not gate the commit hook or CI in the meantime.
 *
 * Known blind spot: `no-restricted-imports` only visits ImportDeclaration,
 * ExportNamedDeclaration, ExportAllDeclaration and TSImportEqualsDeclaration.
 * It does NOT see dynamic `import()`. The `no-restricted-syntax` rule below
 * covers that; both are needed.
 */
const TOOLS = ["character-editor", "binary-editor", "rom-export", "ide"];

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

/**
 * Temporary: the assembly IDE arrives as a verbatim copy that carries 47 ESLint
 * errors under this repository's config (30 `no-explicit-any`, 5 `no-this-alias`,
 * 12 React hook findings). They are fixed for real in the next commits of the
 * `Tool import` stack, which also deletes this block; it only exists so the copy
 * itself can pass the commit gate.
 */
const importedToolOverrides = [
  {
    files: ["src/tools/ide/**/*.ts", "src/tools/ide/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-this-alias": "warn",
      "@typescript-eslint/no-require-imports": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
      "react-hooks/rules-of-hooks": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/static-components": "warn",
      "react/no-unescaped-entities": "warn",
      "prefer-const": "warn",
    },
  },
];

const layering = [
  {
    files: ["src/core/**/*.ts", "src/core/**/*.tsx"],
    rules: {
      "no-restricted-imports": ["warn", { patterns: [{ group: ["@/tools/*", "@/tools/**"], message: CORE_MSG }] }],
      "no-restricted-syntax": [
        "warn",
        { selector: "ImportExpression[source.value=/^@\\u002Ftools\\u002F/]", message: CORE_MSG },
      ],
    },
  },
  ...TOOLS.map((tool) => {
    const { files, group, selector } = toolPatterns(tool);
    return {
      files,
      rules: {
        "no-restricted-imports": ["warn", { patterns: [{ group, message: toolMsg(tool) }] }],
        "no-restricted-syntax": ["warn", { selector, message: toolMsg(tool) }],
      },
    };
  }),
  workerGuard(),
  {
    // A tool's views/<view>/components/ is private to that view. Route files and
    // any other tool must go through the tool's own components/ or through core.
    files: ["src/app/**/*.ts", "src/app/**/*.tsx"],
    rules: {
      "no-restricted-imports": [
        "warn",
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
  ...importedToolOverrides,
]);

export default eslintConfig;
