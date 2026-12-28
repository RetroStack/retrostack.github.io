/**
 * The bookmark panel's two dialogs: Add or Edit, and Clear All.
 *
 * They were overlays over the panel with no role. Escape did nothing in
 * either, Tab went on to the hex grid behind, and when one closed the focus
 * was left on the page's body, so the next key went nowhere.
 */
import { useState } from "react";
import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DEFAULT_DISPLAY_SETTINGS, type Bookmark } from "@/tools/binary-editor/lib/types";
import { BookmarksPanel } from "../BookmarksPanel";

const SAVED: Bookmark[] = [
  { id: "b1", offset: 0x10, name: "Reset vector", createdAt: 1 },
  { id: "b2", offset: 0x20, name: "Font table", createdAt: 2 },
];

/** The panel over bookmarks it can change, beside something of the page's that can take the focus. */
function Host({ initial = SAVED, onCleared }: { initial?: Bookmark[]; onCleared?: () => void }) {
  const [bookmarks, setBookmarks] = useState(initial);
  return (
    <>
      <BookmarksPanel
        bookmarks={bookmarks}
        cursorOffset={0x40}
        dataLength={0x100}
        displaySettings={DEFAULT_DISPLAY_SETTINGS}
        sortBy="offset"
        onSortChange={() => {}}
        onAddBookmark={(offset, name) => setBookmarks((now) => [...now, { id: `b${now.length + 1}`, offset, name, createdAt: 3 }])}
        onUpdateBookmark={(id, updates) => setBookmarks((now) => now.map((bookmark) => (bookmark.id === id ? { ...bookmark, ...updates } : bookmark)))}
        onRemoveBookmark={(id) => setBookmarks((now) => now.filter((bookmark) => bookmark.id !== id))}
        onClearBookmarks={() => {
          onCleared?.();
          setBookmarks([]);
        }}
        onNavigate={() => {}}
      />
      <button>The hex grid behind</button>
    </>
  );
}

// jsdom lays nothing out, so nothing has an `offsetParent`, which is how the focus trap tells what can be seen.
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentNode;
    },
  });
});
afterAll(() => {
  if (original) Object.defineProperty(HTMLElement.prototype, "offsetParent", original);
});

/** Open a dialog from the button titled `opener`, and wait for the focus to be in it. */
async function open(opener: string, role: "dialog" | "alertdialog" = "dialog") {
  const user = userEvent.setup();
  const button = screen.getByTitle(opener);
  await user.click(button);
  const dialog = await screen.findByRole(role);
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  return { user, button, dialog };
}

const names = () => screen.queryAllByText(/^(Reset vector|Font table|Bookmark at .*|Entry point)$/).map((name) => name.textContent);

describe("the Add Bookmark dialog", () => {
  it("is a dialog by its title, with the focus in its name field", async () => {
    render(<Host />);
    const { dialog } = await open("Add bookmark at cursor");

    expect(dialog).toHaveAccessibleName("Add Bookmark");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByPlaceholderText("Enter bookmark name")).toHaveFocus();
  });

  // The form's names were written over its fields and tied to nothing.
  it("ties Name and Note to their fields, and names the colors as a group", async () => {
    render(<Host />);
    const { dialog } = await open("Add bookmark at cursor");

    expect(within(dialog).getByLabelText("Name")).toBe(within(dialog).getByPlaceholderText("Enter bookmark name"));
    expect(within(dialog).getByLabelText("Note (optional)").tagName).toBe("TEXTAREA");
    expect(within(within(dialog).getByRole("group", { name: "Color" })).getAllByRole("button").length).toBeGreaterThan(2);
  });

  // The chosen color was a ring around it. Each color is named, and one of them says it is chosen.
  it("says which color is chosen, and follows the choice", async () => {
    render(<Host />);
    const { dialog } = await open("Add bookmark at cursor");
    const colors = within(within(dialog).getByRole("group", { name: "Color" })).getAllByRole("button");
    const chosen = () => colors.filter((color) => color.getAttribute("aria-pressed") === "true");

    expect(colors.every((color) => (color.getAttribute("aria-label") ?? "") !== "")).toBe(true);
    expect(chosen()).toHaveLength(1);

    const other = colors.find((color) => color.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(other);

    expect(chosen()).toEqual([other]);
  });

  it("keeps Tab inside it, in both directions", async () => {
    render(<Host />);
    const { user, dialog } = await open("Add bookmark at cursor");

    for (let press = 0; press < 12; press++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    for (let press = 0; press < 12; press++) {
      await user.tab({ shift: true });
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it("closes on Escape without adding anything, keeps the key from the editor behind, and gives the focus back", async () => {
    // Escape is the hex editor's key too: there it drops the selection.
    const heardByThePage = jest.fn();
    const listener = (event: KeyboardEvent) => event.key === "Escape" && heardByThePage();
    window.addEventListener("keydown", listener);
    render(<Host />);
    const { user, button } = await open("Add bookmark at cursor");

    await user.keyboard("{Escape}");
    window.removeEventListener("keydown", listener);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(names()).toEqual(["Reset vector", "Font table"]);
    expect(heardByThePage).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it("adds the bookmark on Enter and gives the focus back", async () => {
    render(<Host />);
    const { user, button, dialog } = await open("Add bookmark at cursor");
    const field = within(dialog).getByPlaceholderText("Enter bookmark name");

    await user.clear(field);
    await user.type(field, "Entry point{Enter}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(names()).toEqual(["Reset vector", "Font table", "Entry point"]);
    expect(button).toHaveFocus();
  });
});

describe("the Edit Bookmark dialog", () => {
  it("is a dialog by its title, and Cancel gives the focus back to the bookmark's Edit button", async () => {
    render(<Host />);
    const user = userEvent.setup();
    const edit = screen.getAllByTitle("Edit")[1]!;
    await user.click(edit);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    expect(dialog).toHaveAccessibleName("Edit Bookmark");
    expect(within(dialog).getByPlaceholderText("Enter bookmark name")).toHaveValue("Font table");

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(edit).toHaveFocus();
  });
});

describe("the Clear All Bookmarks question", () => {
  it("is an alert dialog by its title, with the focus on Cancel", async () => {
    render(<Host />);
    const { dialog } = await open("Clear all bookmarks", "alertdialog");

    expect(dialog).toHaveAccessibleName("Clear All Bookmarks?");
    expect(dialog).toHaveAccessibleDescription("This will remove 2 bookmarks. This action cannot be undone.");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("keeps the bookmarks on Escape, and gives the focus back", async () => {
    const onCleared = jest.fn();
    render(<Host onCleared={onCleared} />);
    const { user, button } = await open("Clear all bookmarks", "alertdialog");

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onCleared).not.toHaveBeenCalled();
    expect(names()).toEqual(["Reset vector", "Font table"]);
    expect(button).toHaveFocus();
  });

  it("clears them once confirmed", async () => {
    const onCleared = jest.fn();
    render(<Host onCleared={onCleared} />);
    const { user, dialog } = await open("Clear all bookmarks", "alertdialog");

    await user.click(within(dialog).getByRole("button", { name: "Clear All" }));

    expect(onCleared).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(names()).toEqual([]);
    expect(screen.getByText("No bookmarks")).toBeInTheDocument();
  });
});

/*
 * A bookmark's Edit and Delete were drawn only while a pointer hovered over
 * its row. Tab reached both, and showed neither.
 */
describe("a bookmark's Edit and Delete, without a pointer over the row", () => {
  it("are reached with Tab, and drawn while the row holds the focus and always where nothing hovers", async () => {
    const user = userEvent.setup();
    render(<Host />);
    const row = screen.getByText("Reset vector").closest(".group") as HTMLElement;
    const edit = within(row).getByTitle("Edit");

    for (let presses = 0; presses < 12 && document.activeElement !== edit; presses++) await user.tab();
    expect(edit).toHaveFocus();

    const actions = edit.parentElement!;
    expect(actions.className).toContain("group-hover:opacity-100");
    expect(actions.className).toContain("group-focus-within:opacity-100");
    expect(actions.className).toContain("[@media(hover:none)]:opacity-100");
  });
});
