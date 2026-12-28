/**
 * The character editor page.
 *
 * The largest view in the tool and the one everything else hangs off: it
 * statically imports both canvases, the sidebar, the toolbars and fourteen
 * modals, so a render harness here exercises far more than the page's own
 * statements. What it asserts is the page's own job - loading a set by id,
 * reporting the three ways that can fail, tracking dirtiness, saving, and
 * opening each modal from its toolbar action.
 *
 * The individual hooks behind it (`useCharacterEditor`, `useDrawingTools`,
 * `useSnapshots`, `useNotes`) have their own suites; this file does not repeat
 * them.
 */
const push = jest.fn();
const replace = jest.fn();
let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, back: jest.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/edit",
}));

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

const getById = jest.fn();
const save = jest.fn();
const deleteSet = jest.fn();
let libraryLoading = false;
/** Render the page again, as the real hook's own state does whenever `loading` changes. */
let libraryChanged: () => void = () => {};
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => {
    const [, rerender] = jest.requireActual<typeof import("react")>("react").useReducer((n: number) => n + 1, 0);
    libraryChanged = rerender;
    return {
      getById,
      save,
      deleteSet,
      loading: libraryLoading,
      characterSets: [...sets.values()],
      error: null,
      refresh: jest.fn(),
    };
  },
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { RESET_QUESTION } from "@/tools/character-editor/lib/messages";
import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { serializeCharacterSet } from "@/core/lib/rom/codec";
import { CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE } from "@/tools/character-editor/lib/storage/keys";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { Page } from "../Page";
import { toasts } from "@/core/lib/__tests__/moduleMocks";

const sets = new Map<string, CharacterSet>();

function seed(id: string, name: string, overrides: Partial<{ isBuiltIn: boolean }> = {}) {
  const set = createMockCharacterSet({
    metadata: { id, name, isBuiltIn: overrides.isBuiltIn ?? false },
    characterCount: 8,
  });
  sets.set(id, set);
  return set;
}

/** Render the editor for `id` and wait past the loading spinner. `param` is the query parameter that carries it. */
async function open(id: string | null = "a", param = "id") {
  searchParams = new URLSearchParams(id ? `${param}=${id}` : "");
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  await waitFor(() => expect(screen.queryByText("Loading character set...")).not.toBeInTheDocument());
  return userEvent.setup();
}

/**
 * Make an edit.
 *
 * Not by clicking the canvas: `getBoundingClientRect` is all zeros in jsdom, so
 * every pointer coordinate the grid derives comes out `NaN` and the click lands
 * on no pixel at all. A transform is a real edit that needs no geometry.
 */
async function dirty(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole("button", { name: "Invert Colors" })[0]);
}

/**
 * A save as the real library does one: it reloads its list afterwards, and its
 * `loading` flag goes up and comes back down while it does.
 */
async function savingAsTheLibraryDoes(): Promise<string> {
  libraryLoading = true;
  act(() => libraryChanged());
  await new Promise((resolve) => setTimeout(resolve, 0));
  libraryLoading = false;
  act(() => libraryChanged());
  return "a";
}

/** Click a toolbar button by its accessible name. */
async function toolbar(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  const buttons = screen.getAllByRole("button", { name });
  await user.click(buttons[0]);
}

/*
 * A generous per-test timeout. Every test here renders the whole editor page -
 * both canvases, three toolbars and fourteen modals - and that is real work,
 * not a hang: the file takes about a minute on its own. Under a full-repo run,
 * with 400-odd suites competing for cores, individual tests went past Jest's
 * 5 s default.
 */
jest.setTimeout(30_000);

/*
 * The same goes for a wait inside a case. Testing Library gives one a second,
 * and on a loaded machine a dialog that follows a key press here came later
 * than that: "asks as before when one is left out" failed in two full runs of
 * two and passed alone. A wait that is met returns at once, so a longer one
 * costs nothing where the page works.
 */
configure({ asyncUtilTimeout: 10_000 });

beforeAll(() => {

  // `ResponsiveToolbar` hides items that do not fit, measured with
  // `offsetWidth` - which jsdom reports as 0, so every toolbar collapses into
  // "More actions" and none of the document actions are reachable by name.
  // A wide viewport is what a desktop editor session actually looks like.
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return 4000;
    },
  });
});

beforeEach(() => {
  installCanvas2D();
  // What autosave kept of one test's edits is offered to the next one for
  // recovery - a dialog over the page that no test here asked for.
  localStorage.clear();
  sets.clear();
  toasts.length = 0;
  libraryLoading = false;
  push.mockReset();
  replace.mockReset();
  save.mockReset().mockResolvedValue(undefined);
  deleteSet.mockReset().mockResolvedValue(undefined);
  getById.mockReset();
  getById.mockImplementation(async (id: string) => sets.get(id) ?? null);
});

afterEach(uninstallCanvas2D);

describe("loading a character set", () => {
  it("spins while the set is being read", async () => {
    seed("a", "Alpha");
    searchParams = new URLSearchParams("id=a");
    render(
      <ToolProvider config={characterEditorConfig}>
        <Page />
      </ToolProvider>,
    );
    expect(screen.getByText("Loading character set...")).toBeInTheDocument();
  });

  it("shows the set's name once it is open", async () => {
    seed("a", "Alpha");
    await open("a");
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
  });

  // Files builds its Open link as ?file=<node id>, as it does for every file type,
  // and a set's file has the set's id. The editor read only ?id=, so Open from Files
  // landed on "No character set ID provided".
  it("opens the set a link from Files names, with ?file=", async () => {
    seed("a", "Alpha");
    await open("a", "file");

    expect(screen.queryByText("No character set ID provided")).not.toBeInTheDocument();
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
  });

  it("takes ?id= over ?file= when a link carries both", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    searchParams = new URLSearchParams("id=b&file=a");
    render(
      <ToolProvider config={characterEditorConfig}>
        <Page />
      </ToolProvider>,
    );
    await waitFor(() => expect(screen.queryByText("Loading character set...")).not.toBeInTheDocument());

    expect(screen.getAllByText("Beta").length).toBeGreaterThan(0);
  });

  it("asks for an id when the URL has none", async () => {
    await open(null);
    expect(screen.getByText("No character set ID provided")).toBeInTheDocument();
  });

  it("says so when the id names nothing", async () => {
    await open("ghost");
    expect(screen.getByText("Character set not found")).toBeInTheDocument();
  });

  it("moves the address on to the set's own id when it was opened by an older one", async () => {
    // A link made before sets were files names a bundled set by its key, or a
    // saved set by its old id. The library still finds the set, and the page
    // then works under the id the set has now: autosave and snapshots are
    // keyed on what the address says.
    const stored = seed("file-id-1", "Apple I", { isBuiltIn: true });
    getById.mockImplementation(async (id: string) => (id === "apple-i-chargen" ? stored : (sets.get(id) ?? null)));

    searchParams = new URLSearchParams("id=apple-i-chargen");
    render(
      <ToolProvider config={characterEditorConfig}>
        <Page />
      </ToolProvider>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/tools/character-rom-editor/edit?id=file-id-1"));
    // Still loading until the address has moved, never "not found" in between.
    expect(screen.getByText("Loading character set...")).toBeInTheDocument();
    expect(screen.queryByText("Character set not found")).toBeNull();
  });

  it("leaves the address alone when it already names the set", async () => {
    seed("a", "Alpha");
    await open("a");
    expect(replace).not.toHaveBeenCalled();
  });

  it("reports a read that fails", async () => {
    getById.mockRejectedValue(new Error("the database is closed"));
    await open("a");
    expect(screen.getByText("the database is closed")).toBeInTheDocument();
    // Asked for with `rethrow`. Without it the library answers null for a
    // store it could not read, and this page said "Character set not found".
    expect(getById).toHaveBeenCalledWith("a", { rethrow: true });
  });

  it("offers a way back to the library from every error", async () => {
    await open(null);
    expect(screen.getByRole("link", { name: /back to library/i })).toHaveAttribute(
      "href",
      "/tools/character-rom-editor",
    );
  });
});

describe("the editor shell", () => {
  it("names the tool and the document", async () => {
    seed("a", "Alpha");
    await open("a");
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
  });

  it("marks a built-in set read-only", async () => {
    seed("a", "Bundled", { isBuiltIn: true });
    await open("a");
    expect(screen.getAllByText("Built-in").length).toBeGreaterThan(0);
  });

  it("does not mark a user set read-only", async () => {
    seed("a", "Mine");
    await open("a");
    expect(screen.queryByText("Built-in")).not.toBeInTheDocument();
  });

  it("draws a canvas for the selected character", async () => {
    seed("a", "Alpha");
    await open("a");
    expect(document.querySelectorAll("canvas").length).toBeGreaterThan(0);
  });
});

describe("editing and saving", () => {
  it("starts clean", async () => {
    seed("a", "Alpha");
    await open("a");
    expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeDisabled();
  });

  it("enables saving once a character changes", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());
  });

  it("writes the edited set back to the library", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());

    await toolbar(user, /^Save Set$/);

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0].metadata.name).toBe("Alpha");
  });

  it("goes clean again after a save", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());

    await toolbar(user, /^Save Set$/);

    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeDisabled());
  });

  it("reports a save that fails and stays dirty", async () => {
    save.mockRejectedValue(new Error("quota exceeded"));
    seed("a", "Alpha");
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());

    await toolbar(user, /^Save Set$/);

    await waitFor(() => expect(toasts.some((t) => t.kind === "error")).toBe(true));
    expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled();
  });
});

describe("leaving through New, Import or Export with unsaved changes", () => {
  // All three used to `router.push` at once. New and Import dropped the
  // unsaved work without a word; Export went to a wizard that reads the
  // library, so the exported file lacked everything drawn since the last save.
  const EXPORT = "/tools/rom-export?ids=a&source=character-rom-editor";

  async function openDirty(overrides: Partial<{ isBuiltIn: boolean }> = {}) {
    seed("a", "Alpha", overrides);
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled());
    return user;
  }

  it("leaves at once when nothing is unsaved", async () => {
    seed("a", "Alpha");
    const user = await open("a");

    await toolbar(user, /^Export Set$/);

    expect(push).toHaveBeenCalledWith(EXPORT);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("asks before Export leaves, and goes nowhere until it is answered", async () => {
    const user = await openDirty();

    await toolbar(user, /^Export Set$/);

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Unsaved Changes");
    expect(dialog).toHaveTextContent(/made from the saved set/);
    expect(push).not.toHaveBeenCalled();
  });

  it("saves and then exports", async () => {
    const user = await openDirty();
    await toolbar(user, /^Export Set$/);

    await user.click(await screen.findByRole("button", { name: "Save and Export" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(EXPORT));
    expect(save).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("stays on the page when that save fails", async () => {
    save.mockRejectedValue(new Error("quota exceeded"));
    const user = await openDirty();
    await toolbar(user, /^Export Set$/);

    await user.click(await screen.findByRole("button", { name: "Save and Export" }));

    await waitFor(() => expect(toasts.some((t) => t.kind === "error")).toBe(true));
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled();
  });

  it("exports the set as last saved when told to, without saving", async () => {
    const user = await openDirty();
    await toolbar(user, /^Export Set$/);

    await user.click(await screen.findByRole("button", { name: "Export Last Saved" }));

    expect(push).toHaveBeenCalledWith(EXPORT);
    expect(save).not.toHaveBeenCalled();
  });

  it("stays, with the changes, on Cancel", async () => {
    const user = await openDirty();
    await toolbar(user, /^Export Set$/);

    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled();
  });

  it("asks before New Set leaves, and saves first when asked to", async () => {
    const user = await openDirty();

    await toolbar(user, /^New Set$/);
    expect(push).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/character-rom-editor/add?from=editor&editId=a"));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("asks before Import Set leaves, and leaves without saving when told to", async () => {
    const user = await openDirty();

    await toolbar(user, /^Import Set$/);
    expect(push).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: "Don't Save" }));

    expect(push).toHaveBeenCalledWith("/tools/character-rom-editor/import?from=editor&editId=a");
    expect(save).not.toHaveBeenCalled();
  });

  it("offers no save for a built-in set, which cannot be saved, and says what the export holds", async () => {
    const user = await openDirty({ isBuiltIn: true });

    await toolbar(user, /^Export Set$/);

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(/Save Set As/);
    expect(screen.queryByRole("button", { name: "Save and Export" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Export Built-In Set" }));
    expect(push).toHaveBeenCalledWith(EXPORT);
  });
});

describe("when the recovery copy cannot be written", () => {
  // The copy that the recovery prompt offers back is written unattended. With
  // the browser's storage full it was not written, and only the console knew.
  const press = (key: string) =>
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    });
  /** What triggers a write outside the timer: the page is about to go away. */
  const leaving = () =>
    act(() => {
      window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    });
  const told = () => toasts.filter((t) => t.kind === "error" && /recovery copy/i.test(t.message));

  it("says so once, keeps saying so in the status bar, and stops when a write lands", async () => {
    seed("a", "Alpha");
    await open("a");
    press("i");
    await waitFor(() => expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled());

    const realSetItem = Storage.prototype.setItem;
    const full = jest.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE) throw new DOMException("full", "QuotaExceededError");
      realSetItem.call(this, key, value);
    });
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      leaving();
      leaving();
      leaving();

      // Three failed writes, one failure to report.
      await waitFor(() => expect(told()).toHaveLength(1));
      expect(told()[0]!.message).toMatch(/Save now/);
      expect(within(screen.getByTestId("editor-status-bar")).getByRole("status")).toHaveTextContent("Recovery copy not saved");
    } finally {
      full.mockRestore();
      quiet.mockRestore();
    }

    leaving();

    await waitFor(() => expect(within(screen.getByTestId("editor-status-bar")).queryByRole("status")).toBeNull());
    expect(told()).toHaveLength(1);
  });
});

/*
 * A set keeps at least one character. With all of them selected the question
 * "Delete 8 selected characters?" was still asked, and only its answer was
 * refused.
 */
describe("Delete with every character selected", () => {
  const press = (key: string, init: KeyboardEventInit = {}) =>
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
    });

  it("says that a set keeps one, and asks nothing", async () => {
    seed("a", "Alpha");
    await open("a");

    press("a", { ctrlKey: true });
    press("Delete");

    await waitFor(() => expect(toasts).toContainEqual({ kind: "error", message: "A set keeps at least one character; leave one out." }));
    expect(screen.queryByText("Delete Characters?")).not.toBeInTheDocument();
  });

  it("asks as before when one is left out", async () => {
    seed("a", "Alpha");
    await open("a");

    press("Delete");

    expect(await screen.findByText("Delete Character?")).toBeInTheDocument();
    expect(toasts.filter((toast) => toast.kind === "error")).toEqual([]);
  });
});

/*
 * Selection mode is how a touch screen selects several characters, and its
 * bar had nothing to do with them: Delete and the transforms are in a toolbar
 * a phone keeps in another sheet.
 */
describe("the selection bar under the character list", () => {
  it("deletes the selected characters, once the question is answered", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    const before = screen.getAllByRole("option").length;
    await user.click(screen.getByTitle("Enter selection mode"));
    // In selection mode a click adds to the selection: the third character beside the first.
    // A bare click: the list follows a pointer to drag-select, with geometry jsdom does not have.
    fireEvent.click(screen.getAllByRole("option")[2]);
    const bar = within(screen.getByRole("toolbar", { name: "Selection actions" }));
    expect(bar.getByText("2")).toBeInTheDocument();

    await user.click(bar.getByRole("button", { name: "Delete" }));
    const question = await screen.findByRole("alertdialog");
    expect(within(question).getByText("Delete Characters?")).toBeInTheDocument();
    await user.click(within(question).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(before - 2));
  });

  it("inverts the selected characters, as the toolbar's button does", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    expect(screen.getByRole("button", { name: /^Undo$/ })).toBeDisabled();
    await user.click(screen.getByTitle("Enter selection mode"));

    await user.click(within(screen.getByRole("toolbar", { name: "Selection actions" })).getByRole("button", { name: "Invert" }));

    // An edit like any other: it can be undone.
    await waitFor(() => expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled());
  });
});

describe("Snapshots by its shortcut, on a layout where Alt changes the letter", () => {
  it("opens for the S key's place, whatever character the layout reports with Alt held", async () => {
    seed("a", "Alpha");
    await open("a");
    expect(screen.queryByRole("dialog", { name: "Snapshots" })).not.toBeInTheDocument();

    // Ctrl+Option+S on a Mac: the key is S, the character "ß".
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ß", code: "KeyS", ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
    });

    expect(await screen.findByRole("dialog", { name: "Snapshots" })).toBeInTheDocument();
  });
});

// Ctrl+Shift+S is Save As in every editor of the site. Here it opened Snapshots.
describe("Save As by the chord every editor saves a copy by", () => {
  it("opens for Ctrl+Shift+S", async () => {
    seed("a", "Alpha");
    await open("a");

    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "S", code: "KeyS", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    });

    expect(await screen.findByRole("dialog", { name: "Save Set As" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Snapshots" })).not.toBeInTheDocument();
  });
});

describe("shortcuts while something is open over the editor", () => {
  // The editor's shortcuts listen on the window, and were switched off only
  // for the shortcut sheet. With any other dialog on screen "i" still
  // inverted the character behind it, and "e" left for the export wizard.
  const press = (key: string, init: KeyboardEventInit = {}) =>
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
    });

  it("edits with a key when nothing is in the way", async () => {
    seed("a", "Alpha");
    await open("a");

    press("i");

    await waitFor(() => expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled());
  });

  it("does not edit behind the Delete Set question", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await toolbar(user, /^Delete Set$/);
    // The page switches its shortcuts off while one of its dialogs is open.
    await screen.findByText('Delete "Alpha"?');

    press("i");
    press("r");

    expect(screen.getByRole("button", { name: /^Undo$/ })).toBeDisabled();
  });

  it("asks about deleting the set in a dialog a screen reader announces, which Escape closes", async () => {
    // The question was a bare overlay: no role, no name, and no key closed it.
    seed("a", "Alpha");
    const user = await open("a");
    await toolbar(user, /^Delete Set$/);

    const question = await screen.findByRole("alertdialog", { name: 'Delete "Alpha"?' });
    expect(question).toHaveAccessibleDescription('"Alpha" is removed from this browser, and undo cannot bring it back.');
    // It deletes for good, so the focus starts on Cancel.
    expect(within(question).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(within(question).getByRole("button", { name: "Delete" })).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByText('Delete "Alpha"?')).toBeNull();
  });

  it("asks for a Save As name in the file dialog, with a named field, which Escape closes from any control", async () => {
    // Save As and Duplicate were bare overlays too, and Escape worked only from the field.
    seed("a", "Alpha");
    const user = await open("a");
    await toolbar(user, /^Save Set As$/);

    const dialog = await screen.findByRole("dialog", { name: "Save Set As" });
    // Offered the name the library gives a duplicate: "(Copy)", not the "(copy)" this page wrote.
    expect(within(dialog).getByRole("textbox", { name: "File name" })).toHaveValue("Alpha (Copy)");

    within(dialog).getByRole("button", { name: "Cancel" }).focus();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Save Set As" })).toBeNull();
  });

  it("asks for a duplicate's name in a dialog as well", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await toolbar(user, /^Duplicate Set$/);

    const dialog = await screen.findByRole("dialog", { name: "Duplicate Character Set" });
    expect(within(dialog).getByRole("textbox", { name: "Name for duplicate" })).toHaveValue("Alpha (Copy)");

    within(dialog).getByRole("button", { name: "Cancel" }).focus();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Duplicate Character Set" })).toBeNull();
  });

  it("asks about resetting the set in a dialog as well", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    press("i");
    await waitFor(() => expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled());
    await toolbar(user, /^Reset Set$/);

    const question = await screen.findByRole("alertdialog", { name: "Reset to Last Saved?" });
    expect(within(question).getByRole("button", { name: "Reset" })).toBeInTheDocument();
    // The question as the agent's dialog asks it: one object is both.
    expect(question).toHaveTextContent(RESET_QUESTION.message);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    // Escape left the dialog; it did not reset.
    expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled();
  });

  it("does not leave for the export wizard behind a dialog", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await toolbar(user, /^Edit Metadata$/);
    await screen.findByRole("button", { name: "Save" });

    press("e");

    expect(push).not.toHaveBeenCalled();
  });

  it("does not edit behind the question about recovering unsaved changes", async () => {
    const stored = seed("a", "Alpha");
    // What autosave kept from an earlier visit, so the page opens on the question.
    const kept = serializeCharacterSet(stored);
    localStorage.setItem(
      CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
      JSON.stringify({ entityId: "a", characterSetId: "a", binaryData: kept.binaryData, config: kept.config, selectedIndex: 0, timestamp: 1, isDirty: true }),
    );
    await open("a");
    await screen.findByText("Recover Unsaved Changes?");

    press("i");

    expect(screen.getByRole("button", { name: /^Undo$/ })).toBeDisabled();
  });
});

describe("undo and redo", () => {
  it("has nothing to undo on arrival", async () => {
    seed("a", "Alpha");
    await open("a");
    expect(screen.getByRole("button", { name: /^Undo$/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Redo$/ })).toBeDisabled();
  });

  it("undoes an edit and offers it back", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled());

    await toolbar(user, /^Undo$/);

    await waitFor(() => expect(screen.getByRole("button", { name: /^Redo$/ })).toBeEnabled());
    // Back at the pixels that were opened, there is nothing to save. This
    // used to stay enabled: the unsaved flag was set by any edit and cleared
    // only by a save or a reset.
    expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeDisabled();
  });

  it("offers Save again after undoing past a save", async () => {
    seed("a", "Alpha");
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());
    await toolbar(user, /^Save Set$/);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeDisabled());

    // The saved set holds the edit; the screen no longer does.
    await toolbar(user, /^Undo$/);

    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());
  });

  it("keeps the undo history and the selected character across a save", async () => {
    // The library reloads its list after every save, and says so through its
    // loading flag. The page read the set again when that flag came back
    // down, which reset the editor: no undo, and back on the first character.
    save.mockImplementation(savingAsTheLibraryDoes);
    seed("a", "Alpha");
    const user = await open("a");
    await user.click(screen.getAllByRole("option")[3]);
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());

    await toolbar(user, /^Save Set$/);
    // Named by what was saved: it said "Saved successfully" of whatever it was.
    await waitFor(() => expect(toasts.some((t) => t.message === 'Saved "Alpha"')).toBe(true));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeDisabled());

    expect(getById).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled();
    expect(screen.getAllByRole("option")[3]).toHaveAttribute("aria-selected", "true");
  });

  it("keeps unsaved pixels when the set's info is edited", async () => {
    // Edit Metadata saves the name and description, not the pixels on screen. The
    // reload that followed it put the stored pixels back, so an unsaved edit
    // was gone, with nothing left to undo.
    save.mockImplementation(savingAsTheLibraryDoes);
    seed("a", "Alpha");
    const user = await open("a");
    await dirty(user);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled());

    await toolbar(user, /^Edit Metadata$/);
    await user.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() => expect(toasts.some((t) => t.message === "Metadata updated")).toBe(true));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save" })).toBeNull());

    // The pixel edit is still there, still unsaved and still undoable.
    expect(screen.getByRole("button", { name: /^Save Set$/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /^Undo$/ })).toBeEnabled();
    expect(getById).toHaveBeenCalledTimes(1);
  });
});

/*
 * On a phone the header had the set's name and nothing of the character: its
 * place and the count were the wide header's alone, and the way to the next
 * character was the grid in a sheet.
 */
describe("the editor on a small screen", () => {
  it("says which character is open in the header, and steps to its neighbors from there", async () => {
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...matchMedia(query), matches: query === "(max-width: 1023px)" })) as typeof window.matchMedia;
    try {
      seed("a", "Alpha");
      await open("a");
      const header = within(screen.getByTestId("small-screen-editor-header"));
      expect(header.getByText("#0 · 0x00 of 8")).toBeInTheDocument();
      expect(header.getByRole("button", { name: "Previous Character" })).toBeDisabled();

      fireEvent.click(header.getByRole("button", { name: "Next Character" }));
      expect(header.getByText("#1 · 0x01 of 8")).toBeInTheDocument();

      fireEvent.click(header.getByRole("button", { name: "Previous Character" }));
      expect(header.getByText("#0 · 0x00 of 8")).toBeInTheDocument();
    } finally {
      window.matchMedia = matchMedia;
    }
  });
});
