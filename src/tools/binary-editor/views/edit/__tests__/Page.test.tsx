import type React from "react";
/**
 * Tests for the edit page's document load.
 *
 * The page loads its document in an effect that depends on callbacks from
 * `useBinaryLibrary`. These tests render the real page - editor, grid, panels
 * and status bar - with its collaborators mocked the way the other page tests
 * do, and assert on what the user sees: the bytes in the grid, the selection
 * readout and the dirty badge.
 *
 * `useBinaryLibrary` is mocked with hoisted, stable functions so that the one
 * thing a test changes between renders is the thing it says it changes.
 */

import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import { Page } from "../Page";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import {
  BINARY_EDITOR_SESSION_KEY_PENDING_FILE,
  BINARY_EDITOR_SESSION_KEY_PENDING_FILENAME,
} from "@/tools/binary-editor/lib/storage/keys";
import { createDocumentFromFile } from "@/tools/binary-editor/lib/types";

// One object for the life of a test, as the real hook's is for the life of a URL.
let mockSearchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => "/tools/binary-rom-editor/edit",
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const mockShowToast = jest.fn();
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    showToast: mockShowToast,
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  }),
}));

const mockGetById = jest.fn<Promise<ReturnType<typeof createDocumentFromFile> | null>, [string]>(async () => null);
let mockLoadCharacterRom = jest.fn(async () => null);
const mockSave = jest.fn();
const mockDeleteDocument = jest.fn();
const mockNameExists = jest.fn(async () => false);
jest.mock("@/tools/binary-editor/hooks/useBinaryLibrary", () => ({
  useBinaryLibrary: () => ({
    getById: mockGetById,
    loadCharacterRom: mockLoadCharacterRom,
    save: mockSave,
    deleteDocument: mockDeleteDocument,
    nameExists: mockNameExists,
  }),
}));

function ramp(length: number, start = 0): Uint8Array {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) data[i] = (start + i) % 256;
  return data;
}

/** The same one-shot handoff the landing page and the library use. */
function seedPendingFile(bytes: Uint8Array, name: string): void {
  sessionStorage.setItem(BINARY_EDITOR_SESSION_KEY_PENDING_FILE, Buffer.from(bytes).toString("base64"));
  sessionStorage.setItem(BINARY_EDITOR_SESSION_KEY_PENDING_FILENAME, name);
}

/** The hex cell for an offset; the ASCII cell carries the same attribute but comes later in the row. */
function hexCell(offset: number): HTMLElement | null {
  return document.querySelector(`[data-offset="${offset}"]`);
}

/** The status bar's dirty badge - "Modified" is also the file-info panel's date label. */
function dirtyBadge(): HTMLElement | null {
  return within(screen.getByTestId("editor-status-bar")).queryByText("Modified");
}

beforeAll(() => {
  // jsdom has no ResizeObserver; the toolbar and the grid only need it to exist.
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
  // Ctrl+V is the one edit path the page wires to the grid; it reads the clipboard.
  Object.defineProperty(navigator, "clipboard", {
    value: { readText: async () => "FF", writeText: async () => {} },
    configurable: true,
  });
});

beforeEach(() => {
  sessionStorage.clear();
  mockSearchParams = new URLSearchParams();
  mockLoadCharacterRom = jest.fn(async () => null);
  mockGetById.mockReset();
  mockGetById.mockImplementation(async () => null);
  mockShowToast.mockClear();
});

describe("edit page document load", () => {
  it("keeps an edit and the selection when useBinaryLibrary's callbacks change identity", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;
    const { rerender } = render(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    expect(hexCell(0)?.textContent).toBe("00");

    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
    await waitFor(() => expect(dirtyBadge()).not.toBeNull());

    // The character storage module landing is what re-creates `loadCharacterRom`.
    mockLoadCharacterRom = jest.fn(async () => null);
    rerender(wrap(<Page />));
    await act(async () => {});

    expect(hexCell(0)?.textContent).toBe("FF");
    expect(dirtyBadge()).not.toBeNull();
    expect(screen.getByText("Selected:")).toBeInTheDocument();
    expect(mockShowToast).not.toHaveBeenCalledWith("Failed to load document", "error");
  });

  it("loads the document named by the route, and a different one when the route changes", async () => {
    mockGetById.mockImplementation(async (id) =>
      id === "doc-1"
        ? createDocumentFromFile({ name: "first.bin" } as File, ramp(32, 0x10))
        : createDocumentFromFile({ name: "second.bin" } as File, ramp(32, 0x40)),
    );
    mockSearchParams = new URLSearchParams("id=doc-1");
    const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;
    const { rerender } = render(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("10"));
    expect(mockGetById).toHaveBeenCalledTimes(1);

    mockSearchParams = new URLSearchParams("id=doc-2");
    rerender(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("40"));
    expect(mockGetById).toHaveBeenLastCalledWith("doc-2");
  });
});
