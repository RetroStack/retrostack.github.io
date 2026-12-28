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

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

  /** The wizard at its dimensions, for a set called `name`. */
  async function sizing(name: string) {
    const user = userEvent.setup();
    await renderPage(<AddPage />);
    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: name } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(await screen.findByText("Create New"));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    return (await screen.findByLabelText("Width (pixels)")) as HTMLInputElement;
  }

  /*
   * A width of 20 was not taken and nothing said so: the field went back to
   * what it held. Then it said so, and still went back at once, with the 20
   * gone from under the cursor. The text stays now, marked, with the line
   * that says what the field takes, and the field takes the most it can
   * when it is left. The hint is built from the limit the page enforces.
   */
  it("says what a size field takes while a value outside it is typed, keeps the text, and takes the most when the field is left", async () => {
    const width = await sizing("Ranged");

    fireEvent.change(width, { target: { value: "20" } });

    expect(await screen.findByText("Width takes 1–16 pixels.")).toBeInTheDocument();
    expect(width.value).toBe("20");
    expect(width).toHaveAttribute("aria-invalid", "true");

    fireEvent.blur(width);
    expect(width.value).toBe("16");
    expect(screen.queryByText("Width takes 1–16 pixels.")).toBeNull();

    // A value it takes says nothing.
    fireEvent.change(width, { target: { value: "6" } });
    expect(screen.queryByText("Width takes 1–16 pixels.")).toBeNull();
    fireEvent.blur(width);
    expect(width.value).toBe("6");
  });

  // An emptied field went back to what it held at once: the 8 could not be taken out to type 12.
  it("lets a size be cleared and typed again", async () => {
    const width = await sizing("Retyped");

    fireEvent.change(width, { target: { value: "" } });
    expect(width.value).toBe("");
    fireEvent.change(width, { target: { value: "1" } });
    fireEvent.change(width, { target: { value: "12" } });
    fireEvent.blur(width);

    expect(width.value).toBe("12");
  });

  it("names the character count's field, and says what it takes", async () => {
    await sizing("Counted");
    const count = screen.getByRole("spinbutton", { name: "Number of Characters" }) as HTMLInputElement;

    fireEvent.change(count, { target: { value: "0" } });

    expect(await screen.findByText(/^The character count takes 1–\d+ characters\.$/)).toBeInTheDocument();
    expect(count.value).toBe("0");
    fireEvent.blur(count);
    expect(count.value).toBe("1");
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

/*
 * The wizard's two sources and its nine anchor positions showed which was
 * chosen by a border's color. The anchors had a tooltip for a name, in a
 * third copy of the nine buttons.
 */
describe("what the new-set wizard has chosen, said as well as shown", () => {
  async function toSource() {
    const user = userEvent.setup();
    await renderPage(<AddPage />);
    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "New Set" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await screen.findByText("Create New");
    return user;
  }
  const pressed = (name: RegExp) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

  it("says which source is chosen", async () => {
    const user = await toSource();
    expect(pressed(/Create New/)).toBe("true");
    expect(pressed(/Copy from Existing/)).toBe("false");

    await user.click(screen.getByRole("button", { name: /Copy from Existing/ }));

    expect(pressed(/Create New/)).toBe("false");
    expect(pressed(/Copy from Existing/)).toBe("true");
  });

  it("names the anchor positions a resized copy is placed by, and says which one holds", async () => {
    const user = await toSource();
    await user.click(screen.getByRole("button", { name: /Copy from Existing/ }));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(await screen.findByText("Alpha"));
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    // A copy at another size has to be placed: only then is there an anchor to choose.
    const width = (await screen.findByLabelText("Width (pixels)")) as HTMLInputElement;
    fireEvent.change(width, { target: { value: "12" } });
    fireEvent.blur(width);

    const anchors = within(await screen.findByRole("group", { name: "Anchor Position" })).getAllByRole("button");
    expect(anchors.map((anchor) => anchor.getAttribute("aria-label"))).toEqual(["Top Left", "Top Center", "Top Right", "Middle Left", "Middle Center", "Middle Right", "Bottom Left", "Bottom Center", "Bottom Right"]);
    expect(anchors.map((anchor) => anchor.getAttribute("aria-pressed")).indexOf("true")).toBe(0);

    fireEvent.click(anchors[8]);
    expect(anchors.map((anchor) => anchor.getAttribute("aria-pressed")).filter((state) => state === "true")).toHaveLength(1);
    expect(anchors[8]).toHaveAttribute("aria-pressed", "true");
  });
});

describe("exporting the whole library", () => {
  /** The Export action, which is disabled until something is selected. */
  const exportButton = () =>
    screen
      .getAllByRole("button", { name: /export/i })
      .find((candidate) => !candidate.hasAttribute("disabled"))!;


  // The page drew a heading of its own over the one every tool page has: two first-level headings, saying the same.
  it("has one first-level heading, which names the page", async () => {
    await renderPage(<ExportAllPage />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual(["Export Character Sets"]);
    // The title is still drawn, for the eye.
    expect(screen.getAllByText("Export Character Sets")).toHaveLength(2);
  });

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

  // A ticked set was a border's color.
  it("says which sets are ticked", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);
    const row = (name: string) => screen.getAllByText(name)[0].closest("button")!;
    expect(row("Alpha")).toHaveAttribute("aria-pressed", "false");

    await user.click(row("Alpha"));

    expect(row("Alpha")).toHaveAttribute("aria-pressed", "true");
    expect(row("Beta")).toHaveAttribute("aria-pressed", "false");
  });

  it("will not export with nothing selected", async () => {
    await renderPage(<ExportAllPage />);
    const button = screen.getAllByRole("button", { name: /export/i })[0];
    expect(button).toBeDisabled();
  });

  /*
   * "Select All" chose the sets the filters show and no others, and "Add
   * Filtered" said the same of itself in another word. Each is named for
   * what it does to what is shown.
   */
  it("selects the sets that are shown and no others, and adds the ones shown to a selection", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);
    const selected = () => screen.getByText(/selected/).textContent;
    const search = () => screen.getAllByPlaceholderText(/search/i)[0];

    await user.type(search(), "Alpha");
    await waitFor(() => expect(screen.queryByText("Beta")).toBeNull());
    await user.click(screen.getByRole("button", { name: "Select Shown" }));
    expect(selected()).toMatch(/^1 selected/);

    await user.clear(search());
    await user.type(search(), "Beta");
    await waitFor(() => expect(screen.queryByText("Alpha")).toBeNull());
    await user.click(screen.getByRole("button", { name: "Add Shown" }));
    expect(selected()).toMatch(/^2 selected/);

    expect(screen.queryByRole("button", { name: "Select All" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add Filtered" })).toBeNull();
  });

  it("writes one JSON document holding the selected sets", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);

    await user.click(screen.getByRole("button", { name: "Select Shown" }));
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
    await user.click(screen.getByRole("button", { name: "Select Shown" }));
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
    await user.click(screen.getByRole("button", { name: "Select Shown" }));
    await user.click(exportButton());

    await waitFor(() =>
      expect(toasts).toContainEqual({ kind: "success", message: "Exported 2 character sets" }),
    );
  });

  it("clears the selection", async () => {
    const user = userEvent.setup();
    await renderPage(<ExportAllPage />);
    await user.click(screen.getByRole("button", { name: "Select Shown" }));
    expect(exportButton()).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Clear Selection" }));

    await waitFor(() => expect(screen.getAllByRole("button", { name: /export/i })[0]).toBeDisabled());
  });
});
