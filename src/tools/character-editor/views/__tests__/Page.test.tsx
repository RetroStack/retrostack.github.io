/**
 * The character set library - the tool's front door.
 *
 * It composes the shared library layout with this tool's own filters and cards,
 * so what is asserted here is the composition: which sets are listed, what the
 * filters and search do to that list, and the destructive actions being
 * confirmed before they run.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor"));

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

// The library's storage, not the library: the real hook lists, pins and
// reloads what is stored, so what is asserted is what the page then shows.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { Page } from "../Page";
import { navigation, toasts } from "@/core/lib/__tests__/moduleMocks";
import { libraryStorage, listInStoredOrder, resetLibraryStorage } from "@/tools/character-editor/lib/__tests__/libraryStorage";
const { push } = navigation;

/** The names in the library, as stored. */
const stored = () => libraryStorage.current.sets.map((set) => set.metadata.name).sort();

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
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return 4000;
    },
  });
});

beforeEach(() => {
  installCanvas2D();
  resetLibraryStorage().sets.push(makeSet("Alpha"), makeSet("Beta"), makeSet("Bundled", { isBuiltIn: true }));
  listInStoredOrder();
  toasts.length = 0;
  push.mockReset();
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

  // A browser with no IndexedDB holds the sets in memory. Unsaid, the library looks as it always does.
  it("says that the sets are not kept when they are held in memory for the visit", async () => {
    Object.defineProperty(libraryStorage.current, "backend", { value: "memory" });

    await open();

    expect(screen.getByRole("status", { name: "Storage" })).toHaveTextContent(
      "This browser is not providing IndexedDB, so character sets are held in memory for this visit only. They are gone when this tab is closed or reloaded: export what you want to keep.",
    );
  });

  it("says nothing of storage where the sets are in the database", async () => {
    Object.defineProperty(libraryStorage.current, "backend", { value: "indexeddb" });

    await open();

    expect(screen.queryByRole("status", { name: "Storage" })).toBeNull();
  });

  it("says so when the library is empty", async () => {
    resetLibraryStorage();
    await open();
    expect(screen.getByText("0 character sets")).toBeInTheDocument();
    expect(screen.getByText("Add a character set")).toBeInTheDocument();
  });

  it("says the library failed to load, gives the reason, and tries again when asked", async () => {
    // The hook logs a library it could not load; this case is about what the page shows.
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const storage = libraryStorage.current;
    const read = jest.spyOn(storage, "getAll").mockRejectedValueOnce(new Error("the database is unavailable"));
    const user = await open();

    expect(screen.getByRole("heading", { name: "Failed to load library" })).toBeInTheDocument();
    expect(screen.getByText("the database is unavailable")).toBeInTheDocument();
    // No set is listed beside the failure, and the page does not try again by itself.
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Try Again" }));

    // Asked again, the store answers, and the sets are listed where the failure was.
    await waitFor(() => expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0));
    expect(screen.queryByRole("heading", { name: "Failed to load library" })).not.toBeInTheDocument();
    consoleError.mockRestore();
  });
});

// The Tour button was shown once the tour had been finished or dismissed, and not to someone who had yet to take it.
describe("the tour", () => {
  it("is offered from the library's header before it has ever been taken", async () => {
    await open();

    expect(screen.getByRole("button", { name: /Tour/ })).toBeInTheDocument();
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

    await user.click(screen.getByRole("button", { name: "Clear All Filters" }));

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

    expect(stored()).toEqual(["Alpha", "Beta", "Bundled"]);
  });

  it("pins a set from its menu", async () => {
    const user = await open();

    await user.click(screen.getAllByRole("button", { name: "Character set actions" })[0]);
    await user.click(await screen.findByText("Pin to top"));

    // One set is pinned in the store, and no other.
    await waitFor(() => expect(libraryStorage.current.sets.filter((set) => set.metadata.isPinned)).toHaveLength(1));
  });

  it("links to the add and import routes", async () => {
    await open();
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toContain("/tools/character-rom-editor/add");
    expect(hrefs).toContain("/tools/character-rom-editor/import");
  });
});
