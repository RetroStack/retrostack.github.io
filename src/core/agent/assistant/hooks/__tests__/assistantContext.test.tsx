/**
 * Where the assistant is offered: inside the host, in a browser that can run
 * it and is not automated, and to the owner while it is the owner's only.
 */
import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import type { StoreApi } from "zustand/vanilla";
import type { AssistantState } from "@/core/agent/assistant/lib/assistantStore";
import { AssistantContext, OWNER_MODE_ONLY, useOfferedAssistant } from "@/core/agent/assistant/hooks/assistantContext";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER, CORE_STORAGE_KEY_OWNER_MODE } from "@/core/lib/storage/keys";

const store = {} as StoreApi<AssistantState>;
const inHost = ({ children }: { children: ReactNode }) => <AssistantContext.Provider value={store}>{children}</AssistantContext.Provider>;
const WITH_GPU = { gpu: {}, webdriver: false };

beforeEach(() => {
  localStorage.clear();
  // The owner's browser, so that what is asked here is the browser's own fitness.
  if (OWNER_MODE_ONLY) localStorage.setItem(CORE_STORAGE_KEY_OWNER_MODE, "true");
});

describe("useOfferedAssistant", () => {
  it("is the host's store in a browser with a GPU that nobody is driving", () => {
    const { result } = renderHook(() => useOfferedAssistant({ nav: WITH_GPU, storage: createMemoryStorage() }), { wrapper: inHost });

    expect(result.current).toBe(store);
  });

  it("is nothing without a GPU, and nothing outside the host", () => {
    expect(renderHook(() => useOfferedAssistant({ nav: { webdriver: false }, storage: createMemoryStorage() }), { wrapper: inHost }).result.current).toBeNull();
    expect(renderHook(() => useOfferedAssistant({ nav: WITH_GPU, storage: createMemoryStorage() })).result.current).toBeNull();
  });

  it("is nothing in an automated browser, unless the store it is given says to offer it there", () => {
    const driven = { gpu: {}, webdriver: true };
    const asked = createMemoryStorage();
    asked.setItem(CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER, "true");

    expect(renderHook(() => useOfferedAssistant({ nav: driven, storage: createMemoryStorage() }), { wrapper: inHost }).result.current).toBeNull();
    expect(renderHook(() => useOfferedAssistant({ nav: driven, storage: asked }), { wrapper: inHost }).result.current).toBe(store);
    // The browser's own store was not what was read.
    expect(localStorage.getItem(CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER)).toBeNull();
  });

  it("reads this browser when it is given nothing, as every caller does", () => {
    // jsdom has no GPU.
    expect(renderHook(() => useOfferedAssistant(), { wrapper: inHost }).result.current).toBeNull();
  });
});
