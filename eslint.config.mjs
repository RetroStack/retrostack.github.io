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
const TOOLS = ["character-editor", "binary-editor", "rom-export"];

const CORE_MSG =
  "src/core/ must not import from src/tools/. Core is shared infrastructure; " +
  "move the tool-specific piece into the tool, or promote the shared piece into core.";

const toolMsg = (tool) =>
  `src/tools/${tool}/ must not import from another tool. Anything two tools need belongs in src/core/.`;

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
    const others = TOOLS.filter((t) => t !== tool);
    return {
      files: [`src/tools/${tool}/**/*.ts`, `src/tools/${tool}/**/*.tsx`],
      rules: {
        "no-restricted-imports": [
          "warn",
          { patterns: [{ group: others.flatMap((o) => [`@/tools/${o}`, `@/tools/${o}/**`]), message: toolMsg(tool) }] },
        ],
        "no-restricted-syntax": [
          "warn",
          {
            selector: `ImportExpression[source.value=/^@\\u002Ftools\\u002F(${others.join("|")})\\u002F/]`,
            message: toolMsg(tool),
          },
        ],
      },
    };
  }),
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
]);

export default eslintConfig;
