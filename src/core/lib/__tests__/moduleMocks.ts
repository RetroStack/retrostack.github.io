/**
 * The module mocks many suites wrote out by hand, as factories.
 *
 *     jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
 *     import { toasts } from "@/core/lib/__tests__/moduleMocks";
 *
 * A factory records into this module's own arrays and spies, which the suite
 * imports: one copy of the module, so both sides see the same ones. A suite
 * clears them in its own `beforeEach`, as it cleared the ones it declared.
 *
 * **Not for a suite that calls `jest.resetModules()`.** A page required again
 * after the reset gets a new copy of this module with it, and records where
 * the suite is not looking. `moduleMocks.test.ts` shows it happening.
 *
 * Lives beside `canvasFake.ts`, for the same reasons: suites across the tools
 * use it, and Jest neither runs a non-`.test` file here nor counts it as source.
 */

export interface RecordedToast {
  kind: string;
  message: string;
}

/** Every toast a mocked `useToast` was asked to show, oldest first. */
export const toasts: RecordedToast[] = [];

/** `@/core/components/toast/useToast`, recording into `toasts`. */
export function toastModule() {
  const say = (kind: string) => (message: string) => {
    toasts.push({ kind, message });
  };
  return {
    // A new object on every call, as a context value can be: a component must not take that for news.
    useToast: () => ({
      success: say("success"),
      error: say("error"),
      warning: say("warning"),
      info: say("info"),
      showToast: (message: string, kind = "info") => {
        toasts.push({ kind, message });
      },
    }),
  };
}

export interface RecordedDownload {
  blob: Blob;
  name: string;
}

/** Every file a mocked `triggerDownload` was handed, oldest first. */
export const downloads: RecordedDownload[] = [];

/** `@/core/lib/download`, recording into `downloads` where the browser would save a file. */
export function downloadModule() {
  return {
    triggerDownload: (blob: Blob, name: string) => {
      downloads.push({ blob, name });
    },
  };
}

/** The router's spies, and the address a mocked `next/navigation` reports. A suite sets `searchParams` before it renders. */
export const navigation = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  prefetch: jest.fn(),
  pathname: "/",
  searchParams: new URLSearchParams(),
};

/** `next/navigation` at `pathname`, with `navigation`'s spies for a router. */
export function navigationModule(pathname = "/") {
  navigation.pathname = pathname;
  const router = { push: navigation.push, replace: navigation.replace, back: navigation.back, prefetch: navigation.prefetch };
  return {
    useRouter: () => router,
    usePathname: () => navigation.pathname,
    useSearchParams: () => navigation.searchParams,
  };
}
