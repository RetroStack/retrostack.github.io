/**
 * The editor's fourteen modals, opened the way a user opens them.
 *
 * Each is rendered from the page rather than in isolation, because every one of
 * them takes its data from editor state that the page owns - the current
 * character, the whole set, the library, the snapshot store. A modal rendered
 * against hand-built props would be testing the props.
 *
 * Where a modal has behaviour of its own worth pinning - a validated input, a
 * destructive confirmation, a generated share link - that is asserted too;
 * where it is a viewer, the assertion is that it opens with the right content
 * and closes.
 */
const push = jest.fn();
let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/edit",
}));

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

const getById = jest.fn();
const save = jest.fn();
const deleteSet = jest.fn();
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({
    getById,
    save,
    deleteSet,
    loading: false,
    characterSets: [...sets.values()],
    error: null,
    refresh: jest.fn(),
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { Page } from "../Page";
import { toasts } from "@/core/lib/__tests__/moduleMocks";

const sets = new Map<string, CharacterSet>();

function seed(id: string, name: string, isBuiltIn = false) {
  sets.set(
    id,
    createMockCharacterSet({ metadata: { id, name, isBuiltIn }, characterCount: 8 }),
  );
}

async function open(id = "a") {
  searchParams = new URLSearchParams(`id=${id}`);
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  await waitFor(() => expect(screen.queryByText("Loading character set...")).not.toBeInTheDocument());
  return userEvent.setup();
}

/** Open a modal from its toolbar button and wait for its heading. */
async function openModal(
  user: ReturnType<typeof userEvent.setup>,
  button: string,
  heading: string,
) {
  await user.click(screen.getAllByRole("button", { name: button })[0]);
  // Not `getByText`: several toolbar buttons carry a tooltip with the same
  // label as the modal they open, so once the button has been clicked the text
  // can legitimately appear twice.
  await waitFor(() => expect(screen.getAllByText(heading).length).toBeGreaterThan(0));
}

/*
 * A generous per-test timeout. Every test here renders the whole editor page -
 * both canvases, three toolbars and fourteen modals - and that is real work,
 * not a hang: the file takes about a minute on its own. Under a full-repo run,
 * with 400-odd suites competing for cores, individual tests went past Jest's
 * 5 s default.
 */
jest.setTimeout(30_000);

beforeAll(() => {
  // Without a width every toolbar collapses into "More actions"; see Page.test.
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return 4000;
    },
  });
});

beforeEach(() => {
  installCanvas2D();
  sets.clear();
  toasts.length = 0;
  push.mockReset();
  save.mockReset().mockResolvedValue(undefined);
  deleteSet.mockReset().mockResolvedValue(undefined);
  getById.mockReset();
  getById.mockImplementation(async (id: string) => sets.get(id) ?? null);
  seed("a", "Alpha");
  seed("b", "Beta");
});

afterEach(uninstallCanvas2D);

describe("the viewers", () => {
  it.each([
    ["ASCII Map", "Character Map"],
    ["Preview", "Text Preview"],
    ["Similar", "Similar Character Sets"],
    ["Notes", "Notes"],
    ["Share", "Share Character Set"],
    ["Snapshots", "Snapshots"],
    ["Overlay", "Select Overlay Character Set"],
  ])("%s opens", async (button, heading) => {
    const user = await open();
    await openModal(user, button, heading);
  });

  it("closes again", async () => {
    const user = await open();
    await openModal(user, "ASCII Map", "Character Map");

    // Scoped to the dialog: the page carries other Close buttons, and clicking
    // the wrong one leaves this modal open while the click still succeeds.
    const dialog = screen.getByRole("dialog", { name: "Character Map" });
    await user.click(within(dialog).getAllByRole("button", { name: /close/i })[0]);

    await waitFor(() => expect(screen.queryAllByText("Character Map")).toHaveLength(0));
  });
});

/*
 * The Overlay button is a toggle: with a set overlaid, a click takes the
 * overlay off. Only its color said which it was. That it says "pressed" once
 * a set is overlaid is the toolbar's own test: this page's stand-in library
 * hands the chooser sets it cannot read, so none can be picked here.
 */
describe("the Overlay button", () => {
  it("is a toggle that says it is off while no set is overlaid", async () => {
    await open();

    expect(screen.getAllByRole("button", { name: "Overlay" })[0]).toHaveAttribute("aria-pressed", "false");
    // Notes is highlighted while the set has some, which is not a state the button is in.
    expect(screen.getAllByRole("button", { name: "Notes" })[0]).not.toHaveAttribute("aria-pressed");
  });
});

describe("the ASCII map's own key", () => {
  it("closes on M, as its footer says: \"Press M to toggle\"", async () => {
    // M opened the map and the footer promised it would close it again, but
    // pressing it with the map open only asked for the map to be opened.
    const user = await open();
    await openModal(user, "ASCII Map", "Character Map");

    await user.keyboard("m");

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Character Map" })).toBeNull());
  });
});

describe("Go to character", () => {
  it("jumps to the character that was typed", async () => {
    const user = await open();
    await openModal(user, "Go to", "Go to Character");

    // Decimal or hex, so a text field rather than a number input.
    const field = screen.getByRole("textbox");
    await user.clear(field);
    await user.type(field, "5");
    await user.click(screen.getByRole("button", { name: /^go$/i }));

    await waitFor(() => expect(screen.queryByText("Go to Character")).not.toBeInTheDocument());
  });

  it("closes without moving on cancel", async () => {
    const user = await open();
    await openModal(user, "Go to", "Go to Character");

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    await waitFor(() => expect(screen.queryByText("Go to Character")).not.toBeInTheDocument());
  });
});

describe("Paste Hex", () => {
  it("will not import text that yields no characters", async () => {
    const user = await open();
    await openModal(user, "Paste Hex", "Paste Hex Data");
    const field = screen.getByRole("textbox");

    // Set in one event rather than typed: the value is the input, not the
    // subject, and typing into this dialog is unreliable (see Save As below).
    fireEvent.change(field, { target: { value: "zz zz" } });

    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /^import/i }).pop()).toBeDisabled(),
    );
  });

  it("accepts prefixed hex that fills a character", async () => {
    const user = await open();
    await openModal(user, "Paste Hex", "Paste Hex Data");

    const bytes = ["0xFF", "0x81", "0x81", "0x81", "0x81", "0x81", "0x81", "0xFF"];
    fireEvent.change(screen.getByRole("textbox"), { target: { value: bytes.join(" ") } });

    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /^import/i }).pop()).toBeEnabled(),
    );
  });

  it("reads unprefixed digits as decimal, so bare hex silently loses bytes", async () => {
    const user = await open();
    await openModal(user, "Paste Hex", "Paste Hex Data");

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "FF 81 81 81 81 81 81 FF" },
    });

    // Eight bytes pasted, six detected: the auto-detector settles on decimal,
    // where "81" is a number and "FF" is not. The modal names the format it
    // chose, which is the only clue the user gets - the dialog is titled
    // "Paste Hex Data" and its own hint says hex needs an 0x prefix.
    // And six bytes are short of the eight one character takes here, which the summary now says.
    await waitFor(() =>
      expect(screen.getByText("6 bytes detected (decimal) → no characters: one takes 8 bytes at 8x8")).toBeInTheDocument(),
    );
  });

  it("closes on cancel", async () => {
    const user = await open();
    await openModal(user, "Paste Hex", "Paste Hex Data");

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    await waitFor(() => expect(screen.queryByText("Paste Hex Data")).not.toBeInTheDocument());
  });
});

describe("Copy and import between sets", () => {
  it("opens the copy picker", async () => {
    const user = await open();
    await openModal(user, "Copy from character set", "Copy Character");
  });

  // Paste Hex said what it had done; Copy From, Import Characters and Reorder closed without a word.
  it("says what Copy From did once it is confirmed", async () => {
    const user = await open();
    await openModal(user, "Copy from character set", "Copy Character");
    const dialog = screen.getByRole("dialog", { name: "Copy Character" });

    await user.click(within(dialog).getByTitle("Character 3"));
    await user.click(within(dialog).getByRole("button", { name: "Copy" }));

    await waitFor(() => expect(toasts).toContainEqual({ kind: "success", message: "Copied into 1 character" }));
  });

  it("says nothing when Copy From is cancelled", async () => {
    const user = await open();
    await openModal(user, "Copy from character set", "Copy Character");
    const dialog = screen.getByRole("dialog", { name: "Copy Character" });

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(toasts.filter((toast) => /Copied/.test(toast.message))).toEqual([]);
  });

  it("opens the character importer", async () => {
    const user = await open();
    await openModal(user, "Import characters from another set", "Import Characters");
  });

  it("lists the other sets in the library to import from", async () => {
    const user = await open();
    await openModal(user, "Import characters from another set", "Import Characters");

    await waitFor(() => expect(screen.getAllByText("Beta").length).toBeGreaterThan(0));
  });
});

describe("Reorder, resize and scale", () => {
  it("opens the reorder view", async () => {
    const user = await open();
    await openModal(user, "Reorder", "Reorder Characters");
  });

  it("opens the resize dialog", async () => {
    const user = await open();
    await openModal(user, "Resize Set", "Resize Characters");
  });

  it("opens the scale dialog", async () => {
    const user = await open();
    await openModal(user, "Scale Character", "Scale Characters");
  });

  // Resize and Scale changed the set and closed without a word, where Reorder and Copy From say what they did.
  it("says what size the set is once Resize is applied", async () => {
    const user = await open();
    await openModal(user, "Resize Set", "Resize Characters");
    const dialog = screen.getByRole("dialog", { name: "Resize Characters" });
    const width = within(dialog).getByLabelText("Width");

    // In one step: jsdom lays nothing out, so the dialog's focus trap takes the focus to its box a frame
    // after it opens, and a field left between two keys has ended its edit.
    fireEvent.change(width, { target: { value: "12" } });
    fireEvent.blur(width);
    await user.click(within(dialog).getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(toasts).toContainEqual({ kind: "success", message: "Resized to 12×8" }));
  });

  it("says nothing when Resize is cancelled", async () => {
    const user = await open();
    await openModal(user, "Resize Set", "Resize Characters");

    await user.click(within(screen.getByRole("dialog", { name: "Resize Characters" })).getByRole("button", { name: "Cancel" }));

    expect(toasts.filter((toast) => /Resized/.test(toast.message))).toEqual([]);
  });

  it("says how many characters were scaled once Scale is applied", async () => {
    const user = await open();
    await openModal(user, "Scale Character", "Scale Characters");

    await user.click(within(screen.getByRole("dialog", { name: "Scale Characters" })).getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(toasts).toContainEqual({ kind: "success", message: "Scaled 1 character" }));
  });
});

describe("the destructive confirmations", () => {
  it("asks before deleting the set, and does nothing on cancel", async () => {
    const user = await open();

    await user.click(screen.getAllByRole("button", { name: "Delete Set" })[0]);
    await waitFor(() => expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(deleteSet).not.toHaveBeenCalled();
  });

  it("deletes the set and returns to the library when confirmed", async () => {
    const user = await open();

    await user.click(screen.getAllByRole("button", { name: "Delete Set" })[0]);
    const confirm = await screen.findByRole("button", { name: /^delete$/i });
    await user.click(confirm);

    await waitFor(() => expect(deleteSet).toHaveBeenCalledWith("a"));
    expect(push).toHaveBeenCalledWith("/tools/character-rom-editor");
  });
});

describe("Save As and Duplicate", () => {
  /** Open Save As, name the copy in the file dialog, and commit it. */
  async function saveAs(user: ReturnType<typeof userEvent.setup>, name: string) {
    await user.click(screen.getAllByRole("button", { name: "Save Set As" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Save Set As" });
    fireEvent.change(within(dialog).getByLabelText("File name"), { target: { value: name } });
    await user.click(within(dialog).getByRole("button", { name: /^save$/i }));
    await waitFor(() => expect(save).toHaveBeenCalled());
  }

  it("saves a copy under a new name", async () => {
    const user = await open();

    await saveAs(user, "A copy");

    expect(save.mock.calls[0][0].metadata.name).toBe("A copy");
    // Into the folder the dialog was showing, which the library is told.
    expect(save.mock.calls[0][1]).toEqual({ folder: expect.stringMatching(/^\//) });
  });

  it("gives the copy a new id rather than overwriting the original", async () => {
    const user = await open();

    await saveAs(user, "A copy");

    expect(save.mock.calls[0][0].metadata.id).not.toBe("a");
  });
});

describe("Edit info", () => {
  it("opens the metadata editor on the current set", async () => {
    const user = await open();

    // The toolbar names the dialog it opens: it said "Edit Info" and opened "Edit Metadata".
    await user.click(screen.getAllByRole("button", { name: "Edit Metadata" })[0]);
    expect(await screen.findByRole("heading", { name: "Edit Metadata" })).toBeInTheDocument();

    await waitFor(() => expect(screen.getAllByDisplayValue("Alpha").length).toBeGreaterThan(0));
  });
});

describe("Help", () => {
  it("shows the keyboard shortcuts", async () => {
    const user = await open();

    await user.click(screen.getAllByRole("button", { name: "Help" })[0]);

    await waitFor(() =>
      expect(screen.getAllByText(/keyboard shortcuts/i).length).toBeGreaterThan(0),
    );
  });
});
