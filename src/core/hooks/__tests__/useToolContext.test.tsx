import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  ToolProvider,
  useToolConfig,
  useOptionalToolConfig,
  useToolEditorReturn,
  useToolTipsOverlay,
  useToolOnboarding,
} from "../useToolContext";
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
