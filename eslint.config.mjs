import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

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
  ]),
]);

export default eslintConfig;
