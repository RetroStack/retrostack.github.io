/**
 * The character set library - the tool's front door.
 *
 * It composes the shared library layout with this tool's own filters and cards,
 * so what is asserted here is the composition: which sets are listed, what the
 * filters and search do to that list, and the destructive actions being
 * confirmed before they run.
 */
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/tools/character-rom-editor",
}));

const toasts: { kind: string; message: string }[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: (message: string) => toasts.push({ kind: "success", message }),
    error: (message: string) => toasts.push({ kind: "error", message }),
    warning: (message: string) => toasts.push({ kind: "warning", message }),
    info: (message: string) => toasts.push({ kind: "info", message }),
    showToast: (message: string, kind = "info") => toasts.push({ kind, message }),
  }),
}));

const deleteSet = jest.fn();
const rename = jest.fn();
const togglePinned = jest.fn();
const saveAs = jest.fn();
const updateMetadata = jest.fn();
const refresh = jest.fn();
let libraryLoading = false;
let libraryError: string | null = null;
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({
    characterSets: [...sets],
    loading: libraryLoading,
    error: libraryError,
    storageBackend: "indexeddb",
    refresh,
    deleteSet,
    saveAs,
    rename,
    updateMetadata,
    togglePinned,
    availableSizes: [{ width: 8, height: 8 }],
    getById: async (id: string) => sets.find((s) => s.metadata.id === id) ?? null,
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { Page } from "../Page";

let sets: SerializedCharacterSet[] = [];

function makeSet(name: string, overrides: Partial<{ isBuiltIn: boolean; manufacturer: string; isPinned: boolean }> = {}) {
  // The library lists *serialized* sets - the page decodes `binaryData` to draw
  // each card's preview, so a deserialized set makes it throw on render.
  return createMockSerializedCharacterSet({
    metadata: {
      id: name.toLowerCase(),
      name,
      isBuiltIn: overrides.isBuiltIn ?? false,
      manufacturer: overrides.manufacturer ?? "Tandy",
      isPinned: overrides.isPinned ?? false,
    },
  });
}

async function open() {
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
  return userEvent.setup();
}

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: ResizeObserverStub,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return 4000;
    },
  });
});

beforeEach(() => {
  installCanvas2D();
  sets = [makeSet("Alpha"), makeSet("Beta"), makeSet("Bundled", { isBuiltIn: true })];
  toasts.length = 0;
  libraryLoading = false;
  libraryError = null;
  push.mockReset();
  deleteSet.mockReset().mockResolvedValue(undefined);
  rename.mockReset().mockResolvedValue(undefined);
  togglePinned.mockReset().mockResolvedValue(undefined);
  saveAs.mockReset().mockResolvedValue(undefined);
  updateMetadata.mockReset().mockResolvedValue(undefined);
  refresh.mockReset().mockResolvedValue(undefined);
});

afterEach(uninstallCanvas2D);

describe("listing the library", () => {
  it("shows every character set", async () => {
    await open();
    for (const name of ["Alpha", "Beta", "Bundled"]) {
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    }
  });

  it("names the tool", async () => {
    await open();
    expect(screen.getAllByText(/character rom editor/i).length).toBeGreaterThan(0);
  });

  it("says so when the library is empty", async () => {
    sets = [];
    await open();
    expect(screen.getByText("0 character sets")).toBeInTheDocument();
    expect(screen.getByText("Add a character set")).toBeInTheDocument();
  });

  it("says the library failed to load, gives the reason, and tries again when asked", async () => {
    libraryError = "the database is unavailable";
    const user = await open();

    expect(screen.getByRole("heading", { name: "Failed to load library" })).toBeInTheDocument();
    expect(screen.getByText("the database is unavailable")).toBeInTheDocument();
    // No set is listed beside the failure.
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("searching and filtering", () => {
  it("narrows the list to the matching set", async () => {
    const user = await open();

    const search = screen.getByPlaceholderText(/search/i);
    await user.type(search, "Alph");

    await waitFor(() => expect(screen.queryByText("Beta")).not.toBeInTheDocument());
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
  });

  it("finds nothing for a query that matches nothing", async () => {
    const user = await open();

    await user.type(screen.getByPlaceholderText(/search/i), "zzzz");

    await waitFor(() => expect(screen.queryByText("Alpha")).not.toBeInTheDocument());
  });

  it("says nothing was found, and clearing the filters from there brings the list back", async () => {
    const user = await open();

    await user.type(screen.getByPlaceholderText(/search/i), "zzzz");

    expect(await screen.findByRole("heading", { name: "No results found" })).toBeInTheDocument();
    expect(screen.getByText("Try adjusting your search or filters")).toBeInTheDocument();
    // An empty library offers to add a set; a search that finds nothing does not.
    expect(screen.queryByText("Add a character set")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear all filters" }));

    await waitFor(() => expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0));
    expect(screen.getByPlaceholderText(/search/i)).toHaveValue("");
    expect(screen.queryByRole("heading", { name: "No results found" })).not.toBeInTheDocument();
  });

  it("clears the search and brings the list back", async () => {
    const user = await open();
    const search = screen.getByPlaceholderText(/search/i);
    await user.type(search, "zzzz");
    await waitFor(() => expect(screen.queryByText("Alpha")).not.toBeInTheDocument());

    await user.clear(search);

    await waitFor(() => expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0));
  });
});

describe("acting on a set", () => {
  it("opens the editor from a card's own menu", async () => {
    const user = await open();

    const menus = screen.getAllByRole("button", { name: "Character set actions" });
    await user.click(menus[0]);
    // "Edit" and "Edit Metadata" both start with Edit.
    await user.click(await screen.findByText("Edit", { exact: true, selector: "span" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(expect.stringContaining("edit?id=")),
    );
  });

  it("asks before deleting and does nothing on cancel", async () => {
    const user = await open();

    await user.click(screen.getAllByRole("button", { name: "Character set actions" })[0]);
    await user.click(await screen.findByText("Delete"));
    await user.click(await screen.findByRole("button", { name: /cancel/i }));

    expect(deleteSet).not.toHaveBeenCalled();
  });

  it("pins a set from its menu", async () => {
    const user = await open();

    await user.click(screen.getAllByRole("button", { name: "Character set actions" })[0]);
    await user.click(await screen.findByText("Pin to top"));

    await waitFor(() => expect(togglePinned).toHaveBeenCalled());
  });

  it("links to the add and import routes", async () => {
    await open();
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toContain("/tools/character-rom-editor/add");
    expect(hrefs).toContain("/tools/character-rom-editor/import");
  });
});
