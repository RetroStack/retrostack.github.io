/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  // scripts/ holds the catalog generator and the corpus importer. Their rules -
  // what the gate drops, how consensus is judged - are logic with consequences,
  // so the suites live beside them rather than only in src/.
  roots: ["<rootDir>/src", "<rootDir>/scripts"],
  // A suite is `<name>.test.ts(x)` or `<name>.spec.ts(x)`; the old `?(*.)` prefix also
  // matched bare `spec.ts`, which is what the IDE's CPU instruction tables are called.
  testMatch: ["**/__tests__/**/*.test.ts", "**/__tests__/**/*.test.tsx", "**/*.@(spec|test).ts", "**/*.@(spec|test).tsx"],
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
      { isolatedModules: true, tsconfig: { allowJs: true, module: "commonjs", esModuleInterop: true, target: "ES2020" } },
    ],
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: {
          module: "commonjs",
          moduleResolution: "node",
          esModuleInterop: true,
          skipLibCheck: true,
          strict: true,
          target: "ES2020",
          jsx: "react-jsx",
          baseUrl: ".",
          paths: {
            "@/*": ["src/*"],
          },
        },
      },
    ],
  },
  collectCoverageFrom: [
    "src/**/*.ts",
    "src/**/*.tsx",
    "!src/**/*.d.ts",
    "!src/**/*.stories.{ts,tsx}",
    "!src/**/index.ts",
    // Suites and their fixtures are not the code under test. Counting a
    // helper as covered source inflates the number and, where a threshold is
    // enforced, lets a thin module hide behind a well-exercised fixture.
    "!src/**/__tests__/**",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
  // The only enforced threshold, and deliberately scoped rather than global:
  // the virtual filesystem is what every tool's documents now live in, so a
  // gap in its tests is not the same risk as a gap in a view. The numbers are
  // CLAUDE.md's targets for shared library code. A global threshold would have
  // to be set to whatever the weakest area currently manages, which guards
  // nothing.
  // Aggregated over the directory rather than per file: a glob key applies the
  // numbers to every file individually, which fails on modules that are
  // declarations plus constants (types.ts, keys.ts) and would push us into
  // writing tests that only touch a constant to keep a gate quiet.
  coverageThreshold: {
    "./src/core/vfs/": {
      statements: 90,
      branches: 85,
      functions: 90,
      lines: 90,
    },
  },
};
