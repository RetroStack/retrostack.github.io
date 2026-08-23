/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  roots: ["<rootDir>/src"],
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
  },
  // Everything under node_modules is left untransformed except the ESM-only package above.
  transformIgnorePatterns: ["/node_modules/(?!flexlayout-react/)"],
  transform: {
    "node_modules/flexlayout-react/.+\\.js$": [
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
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
};
