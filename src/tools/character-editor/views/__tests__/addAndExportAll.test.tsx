/**
 * The two remaining library-level views: creating a set from scratch, and
 * bulk-exporting the whole library.
 *
 * Both are small wizards over the same library hook, and both were untested.
 * The assertions are on what they produce - the metadata record handed to
 * `save`, and the archive handed to `triggerDownload` - rather than on the
 * steps having rendered.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor/add"));

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

// The library's storage, not the library: the real hook saves into it and
// lists from it, so what is asserted is what was stored and what is shown.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { Page as AddPage } from "../add/Page";
import { Page as ExportAllPage } from "../export-all/Page";
import { downloads, navigation, toasts } from "@/core/lib/__tests__/moduleMocks";
import { deserializeCharacterSet } from "@/core/lib/rom/codec";
import { libraryOpened, libraryStorage, listInStoredOrder, resetLibraryStorage } from "@/tools/character-editor/lib/__tests__/libraryStorage";
const { push } = navigation;

/** Render a page and let the library open behind it. */
async function renderPage(node: React.ReactElement) {
  const view = render(<ToolProvider config={characterEditorConfig}>{node}</ToolProvider>);
  await libraryOpened();
  return view;
}

/** The set stored under `name`, as the editor would open it. */
const storedSet = (name: string) => {
  const stored = libraryStorage.current.sets.find((set) => set.metadata.name === name);
  return stored && deserializeCharacterSet(stored);
};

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
  resetLibraryStorage().sets.push(
    createMockSerializedCharacterSet({ metadata: { id: "alpha", name: "Alpha" } }),
    createMockSerializedCharacterSet({ metadata: { id: "beta", name: "Beta" } }),
  );
  // The store lists the newest first: the order of the two is given, not left to the clock.
  listInStoredOrder();
  downloads.length = 0;
  toasts.length = 0;
  push.mockReset();
});

afterEach(uninstallCanvas2D);

describe("creating a set from scratch", () => {
  it("starts on the first step", async () => {
    await renderPage(<AddPage />);
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
  });

  it("will not advance without a name", async () => {
    const user = userEvent.setup();
    await renderPage(<AddPage />);

    const next = screen.getByRole("button", { name: /^next$/i });
    expect(next).toBeDisabled();

    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "New Set" } });

    await waitFor(() => expect(next).toBeEnabled());
    await user.click(next);
  });

  it("saves a new set with the chosen name and returns to the editor", async () => {
    const user = userEvent.setup();
    await renderPage(<AddPage />);

    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "New Set" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    // Step 2 chooses the source, step 3 the dimensions.
    await user.click(await screen.findByText("Create New"));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(storedSet("New Set")).toBeDefined());
    expect(storedSet("New Set")!.metadata.isBuiltIn).toBe(false);
    // Beside the two that were there, not in place of one.
    expect(libraryStorage.current.sets).toHaveLength(3);
    // The point of "Create & Edit": the new set opens in the editor.
    expect(push).toHaveBeenCalledWith(expect.stringContaining("edit?id="));
  });

  /*
   * A width of 20 was not taken and nothing said so: the field went back to
   * what it held. The hint is built from the limit the page enforces.
   */
  it("says what a size field takes when a value outside it is typed, and keeps the field's value", async () => {
    const user = userEvent.setup();
    await renderPage(<AddPage />);
    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "Ranged" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(await screen.findByText("Create New"));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    const width = await screen.findByLabelText("Width (pixels)");
    const before = (width as HTMLInputElement).value;

    fireEvent.change(width, { target: { value: "20" } });

    expect(await screen.findByText("Width takes 1–16 pixels.")).toBeInTheDocument();
    expect((width as HTMLInputElement).value).toBe(before);

    // A value it takes clears the hint.
    fireEvent.change(width, { target: { value: "6" } });
    await waitFor(() => expect(screen.queryByText("Width takes 1–16 pixels.")).toBeNull());
    expect((width as HTMLInputElement).value).toBe("6");
  });

  it("creates the character count the user asked for", async () => {
    const user = userEvent.setup();
    await renderPage(<AddPage />);

    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "Sized" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(await screen.findByText("Create New"));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(await screen.findByText("128"));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(storedSet("Sized")).toBeDefined());
    const created = storedSet("Sized")!;
    expect(created.characters).toHaveLength(128);
    expect(created.characters[0].pixels).toHaveLength(created.config.height);
  });
});

describe("exporting the whole library", () => {
  /** The Export action, which is disabled until something is selected. */
  const exportButton = () =>
    screen
      .getAllByRole("button", { name: /export/i })
      .find((candidate) => !candidate.hasAttribute("disabled"))!;

  it("lists every set", async () => {
    await renderPage(<ExportAllPage />);
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Beta").length).toBeGreaterThan(0);
  });

  it("says the library failed to load, gives the reason, and tries again when asked", async () => {
    // The hook logs a library it could not load; this case is about what the page shows.
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(libraryStorage.current, "getAll").mockRejectedValueOnce(new Error("the database is unavailable"));
    await renderPage(<ExportAllPage />);

    expect(screen.getByRole("heading", { name: "Failed to load library" })).toBeInTheDocument();
    expect(screen.getByText("the database is unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Try Again" }));

    // Asked again, the store answers, and the sets are listed where the failure was.
    await waitFor(() => expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0));
    expect(screen.queryByRole("heading", { name: "Failed to load library" })).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("says so when there is nothing to export", async () => {
    resetLibraryStorage();
    await renderPage(<ExportAllPage />);

    expect(screen.getByRole("heading", { name: "No results found" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear All Filters" })).toBeInTheDocument();
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();
  });

  it("will not export with nothing selected", async () => {
    await renderPage(<ExportAllPage />);
    const button = screen.getAllByRole("button", { name: /export/i })[0];
    expect(button).toBeDisabled();
  });

  it("writes one JSON document holding the selected sets", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);

    await user.click(screen.getByRole("button", { name: "Select All" }));
    await user.click(exportButton());

    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0].name).toMatch(/^character-sets-export-\d{4}-\d{2}-\d{2}\.json$/);
    const parsed = JSON.parse(await downloads[0].blob.text());
    expect(parsed.count).toBe(2);
    expect(parsed.characterSets.map((set: { metadata: { name: string } }) => set.metadata.name)).toEqual([
      "Alpha",
      "Beta",
    ]);
  });

  it("writes a shape the tool's own JSON exporter does not read", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);
    await user.click(screen.getByRole("button", { name: "Select All" }));
    await user.click(exportButton());
    await waitFor(() => expect(downloads).toHaveLength(1));

    // `lib/export/jsonExport.ts` writes `version: "1.0"`; this writes
    // `version: 1`, with different keys around it, and neither has an importer.
    // Pinned on both sides so the divergence is visible rather than assumed.
    expect(JSON.parse(await downloads[0].blob.text()).version).toBe(1);
  });

  it("tells the user how many were exported", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);
    await user.click(screen.getByRole("button", { name: "Select All" }));
    await user.click(exportButton());

    await waitFor(() =>
      expect(toasts).toContainEqual({ kind: "success", message: "Exported 2 character sets" }),
    );
  });

  it("clears the selection", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);
    await user.click(screen.getByRole("button", { name: "Select All" }));
    expect(exportButton()).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Clear Selection" }));

    await waitFor(() => expect(screen.getAllByRole("button", { name: /export/i })[0]).toBeDisabled());
  });
});
