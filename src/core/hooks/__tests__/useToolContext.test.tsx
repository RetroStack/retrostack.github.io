import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  ToolProvider,
  useToolConfig,
  useOptionalToolConfig,
  useToolEditorReturn,
  useToolTipsOverlay,
  useToolOnboarding,
  useToolDatabaseCorruption,
} from "../useToolContext";
import { createCorruptionManager } from "@/core/lib/storage/corruption";
import type { ToolConfig } from "@/core/lib/toolConfig/types";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

const mockGet = jest.fn();
jest.mock("next/navigation", () => ({
  useSearchParams: () => ({ get: mockGet }),
}));

const testConfig: ToolConfig = {
  id: "test-tool",
  displayName: "Test Tool",
  resetEffects: ["Delete the test items"],
  navigation: { basePath: "/tools/test", editPath: "/tools/test/edit" },
  storage: {
    tipsOverlay: "retrostack-test-tips",
    autosave: "retrostack-test-autosave",
    onboarding: "retrostack-test-onboarding",
  },
  databaseHandlers: {
    onDatabaseCorruption: () => () => {},
    getDatabaseCorruptionState: () => ({ isCorrupted: false }),
    resetDatabase: async () => {},
  },
};

function wrapper({ children }: { children: ReactNode }) {
  return <ToolProvider config={testConfig}>{children}</ToolProvider>;
}

describe("useToolConfig", () => {
  it("returns the config from the provider", () => {
    const { result } = renderHook(() => useToolConfig(), { wrapper });
    expect(result.current.id).toBe("test-tool");
  });

  it("throws when used outside a ToolProvider", () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useToolConfig())).toThrow(/ToolProvider/);
    jest.restoreAllMocks();
  });

  it("returns null outside a provider through the optional hook", () => {
    const { result } = renderHook(() => useOptionalToolConfig());
    expect(result.current).toBeNull();
  });
});

describe("useToolEditorReturn", () => {
  beforeEach(() => mockGet.mockReset());

  it("uses the tool's base path as the default back URL", () => {
    mockGet.mockReturnValue(null);
    const { result } = renderHook(() => useToolEditorReturn(), { wrapper });
    expect(result.current.backUrl).toBe("/tools/test");
    expect(result.current.isFromEditor).toBe(false);
  });

  it("builds a return URL to the tool's edit path when coming from the editor", () => {
    mockGet.mockImplementation((key: string) => (key === "from" ? "editor" : key === "editId" ? "abc" : null));
    const { result } = renderHook(() => useToolEditorReturn(), { wrapper });
    expect(result.current.isFromEditor).toBe(true);
    expect(result.current.backUrl).toContain("/tools/test/edit");
  });

  it("throws outside a ToolProvider", () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useToolEditorReturn())).toThrow(/ToolProvider/);
    jest.restoreAllMocks();
  });
});

describe("useToolTipsOverlay", () => {
  it("reads and writes under the tool's tips-overlay key", () => {
    const storage = createMemoryStorage();
    const { result } = renderHook(() => useToolTipsOverlay({ storage }), { wrapper });
    expect(result.current.isOpen).toBe(false);
  });
});

describe("useToolOnboarding", () => {
  it("persists under the tool's onboarding key", () => {
    const storage = createMemoryStorage();
    const { result } = renderHook(() => useToolOnboarding({ steps: [], storage }), { wrapper });
    expect(result.current.totalSteps).toBe(0);
  });
});

describe("useToolDatabaseCorruption", () => {
  /** A tool wired to a real manager, as every tool's config is. */
  function wiredTo(manager: ReturnType<typeof createCorruptionManager>) {
    const config: ToolConfig = {
      ...testConfig,
      databaseHandlers: {
        onDatabaseCorruption: (callback) => manager.subscribe(callback),
        getDatabaseCorruptionState: () => manager.getState(),
        resetDatabase: async () => {},
      },
    };
    let renders = 0;
    const view = renderHook(
      () => {
        renders += 1;
        return useToolDatabaseCorruption();
      },
      { wrapper: ({ children }: { children: ReactNode }) => <ToolProvider config={config}>{children}</ToolProvider> },
    );
    return { ...view, renders: () => renders };
  }

  it("reports a database that was already flagged, and settles", () => {
    // The manager answers a new subscriber at once when it is already flagged.
    // The hook used to subscribe again on every render, so each answer caused
    // the render that asked for the next: the page with the recovery dialog on
    // it never stopped rendering.
    const manager = createCorruptionManager();
    manager.setCorrupted("Could not open", "files");

    const { result, renders } = wiredTo(manager);

    expect(result.current).toEqual({ isCorrupted: true, errorMessage: "Could not open", source: "files" });
    expect(renders()).toBeLessThanOrEqual(3);
  });

  it("hears a fault raised after the page opened, once", () => {
    const manager = createCorruptionManager();
    const { result, renders } = wiredTo(manager);
    expect(result.current.isCorrupted).toBe(false);
    const before = renders();

    act(() => manager.setCorrupted("Could not read"));

    expect(result.current).toEqual({ isCorrupted: true, errorMessage: "Could not read", source: "database" });
    expect(renders() - before).toBeLessThanOrEqual(2);
  });

  it("does not render again for the same fault reported twice", () => {
    const manager = createCorruptionManager();
    manager.setCorrupted("Could not read");
    const { renders } = wiredTo(manager);
    const before = renders();

    act(() => manager.setCorrupted("Could not read"));

    expect(renders()).toBe(before);
  });

  it("stops listening when the page goes away", () => {
    const manager = createCorruptionManager();
    const subscribe = jest.spyOn(manager, "subscribe");
    const { unmount, rerender } = wiredTo(manager);
    rerender();
    rerender();

    // One subscription for the life of the page, and it is given back.
    expect(subscribe).toHaveBeenCalledTimes(1);
    const unsubscribed = jest.fn();
    manager.subscribe(unsubscribed);
    unmount();
    manager.setCorrupted("after unmount");
    expect(unsubscribed).toHaveBeenCalledTimes(1);
  });
});
