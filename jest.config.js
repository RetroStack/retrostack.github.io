/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: "ts-jest",
  // A DOM unless a suite says otherwise. One that is about pure logic or Node's
  // own APIs opens with `@jest-environment node` in a docblock, which is also
  // quicker to start; nothing has to say `jsdom`.
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  // scripts/ holds the catalog generator and the corpus importer. Their rules -
  // what the gate drops, how consensus is judged - are logic with consequences,
  // so the suites live beside them rather than only in src/.
  roots: ["<rootDir>/src", "<rootDir>/scripts"],
  // A suite is `<name>.test.ts(x)`. `spec` is not a suite's name here: the IDE's CPU
  // instruction tables are `spec.ts`, and the Playwright specs in e2e/ are `*.spec.ts`.
  testMatch: ["**/*.test.ts", "**/*.test.tsx"],
  moduleNameMapper: {
    // Tool views import their stylesheet (e.g. src/tools/ide/views/Page.tsx); CSS has no
    // meaning under Jest, so it resolves to an empty module. Listed before the alias
    // rule because the first matching pattern wins.
    "\\.css$": "<rootDir>/jest.cssStub.js",
    "^@/(.*)$": "<rootDir>/src/$1",
    // flexlayout-react only exports an ESM entry, which Jest's CommonJS resolver cannot
    // satisfy through the package's exports map; point straight at the file and let the
    // transform below turn it into CommonJS.
    "^flexlayout-react$": "<rootDir>/node_modules/flexlayout-react/dist/index.js",
    // flatbush's exports map offers only its ESM index; its UMD build (flatqueue
    // inlined) loads under CommonJS as it is, so no transform is needed.
    "^flatbush$": "<rootDir>/node_modules/flatbush/flatbush.js",
    // The Brotli decoder's lower entry point is outside its package's export map; the
    // font importer needs it to hold a stream to a size (see fontBytes.ts). tsconfig.json
    // carries the same path for the bundler.
    "^brotli/dec/decode\\.js$": "<rootDir>/node_modules/brotli/dec/decode.js",
  },
  // Everything under node_modules is left untransformed except the ESM-only packages:
  // flexlayout-react above, and brotli, the decoder the font importer unpacks WOFF2 with.
  transformIgnorePatterns: ["/node_modules/(?!(flexlayout-react|brotli)/)"],
  transform: {
    "node_modules/(flexlayout-react|brotli)/.+\\.js$": [
      "ts-jest",
      { tsconfig: { module: "commonjs", moduleResolution: "node", target: "ES2020" } },
    ],
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        // Only what Jest needs different from tsconfig.json, which ts-jest reads
        // first: CommonJS modules and the resolution that goes with them. The
        // rest (JSX, paths, interop) is the project's. `isolatedModules` there
        // makes this a transpile with no type check, so `strict` said here did
        // nothing; `npm run typecheck` is what checks types.
        tsconfig: { module: "commonjs", moduleResolution: "node", target: "ES2020" },
      },
    ],
  },
  // `index.ts` files are counted: the ones this tree has are registries, the
  // one place a CPU, machine, format or device is listed. scripts/ is counted
  // for the same reason its suites run.
  collectCoverageFrom: [
    "src/**/*.ts",
    "src/**/*.tsx",
    "scripts/**/*.ts",
    "!src/**/*.d.ts",
    "!src/**/*.stories.{ts,tsx}",
    // Suites and their fixtures are not the code under test. Counting a
    // helper as covered source inflates the number and, where a threshold is
    // enforced, lets a thin module hide behind a well-exercised fixture.
    "!src/**/__tests__/**",
    "!scripts/**/__tests__/**",
    // The IDE's harnesses and fakes, which its suites share from one folder,
    // and the KiCad viewer's fixture project.
    "!src/tools/ide/testing/**",
    "!src/tools/schematics/testing/**",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
  // Thresholds for the shared layers, and deliberately scoped rather than
  // global. The virtual filesystem is what every tool's documents live in, and
  // the agent registry, the shared hooks, the editor and library frames and the
  // catalogue's functions are what every tool is built on, so a gap in their
  // tests is not the same risk as a gap in a view. The numbers are CLAUDE.md's
  // targets for shared library code, and each directory cleared them by five
  // points or more when it was added. A global threshold would have to be set
  // to whatever the weakest area currently manages, which guards nothing.
  // Aggregated over the directory rather than per file: a glob key applies the
  // numbers to every file individually, which fails on modules that are
  // declarations plus constants (types.ts, keys.ts) and would push us into
  // writing tests that only touch a constant to keep a gate quiet.
  coverageThreshold: Object.fromEntries(
    ["./src/core/vfs/", "./src/core/agent/lib/", "./src/core/hooks/", "./src/core/editor/", "./src/core/library/", "./src/resources/catalog/lib/"].map(
      (directory) => [directory, { statements: 90, branches: 85, functions: 90, lines: 90 }],
    ),
  ),
};
