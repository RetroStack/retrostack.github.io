/**
 * Setup for the DOM suites under __tests__/dom/. Each of them imports this module first.
 *
 * The repository's jest.setup.ts already installs fake-indexeddb (which the ROM
 * persistence layer needs) and the jest-dom matchers, so this only adds what is specific
 * to the IDE: a ResizeObserver stub and a store reset between tests.
 */
import { cleanup } from "@testing-library/react";
import { resetAllStores } from "./helpers/reset-stores";

// The IDE page navigates through the app router, which no suite here mounts.
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => "/tools/ide",
  useSearchParams: () => new URLSearchParams(),
}));

// jsdom has no ResizeObserver, and MonacoEditor, MemoryPanel and ExecutionLogPanel
// construct one on mount. Observing never fires a callback here; tests that need a
// size drive the component's state directly.
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

// jsdom implements no scrolling at all, and DisassemblyPanel scrolls the
// current-PC row into view whenever the disassembly changes.
Element.prototype.scrollIntoView ??= function scrollIntoView() {};

beforeEach(() => {
  // Order matters: display-store uses zustand's persist middleware, so restoring it
  // writes its key back to localStorage. Reset first, then clear, or every test starts
  // with a stray "retro-asm-ide:display-settings" entry.
  resetAllStores();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
});
