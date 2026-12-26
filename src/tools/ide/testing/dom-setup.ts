/**
 * Setup for the IDE suites that render components or pages. Each of them imports this
 * module first.
 *
 * The repository's jest.setup.ts already installs fake-indexeddb (which the ROM
 * persistence layer needs) and the jest-dom matchers, so this only adds what is specific
 * to the IDE: the router and a store reset between tests.
 */
import { cleanup } from "@testing-library/react";
import { resetAllStores } from "@/tools/ide/testing/reset-stores";
import { resetIdeStorageAdoption } from "@/tools/ide/lib/storage/adoption";

// The IDE page navigates through the app router, which no suite here mounts.
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/ide"));

beforeEach(() => {
  // Order matters: display-store uses zustand's persist middleware, so restoring it
  // writes its key back to localStorage. Reset first, then clear, or every test starts
  // with a stray "retrostack-ide-display-settings" entry.
  resetAllStores();
  localStorage.clear();
  sessionStorage.clear();
  // Each test is a page load of its own: the old storage names are looked for again.
  resetIdeStorageAdoption();
});

afterEach(() => {
  cleanup();
});
