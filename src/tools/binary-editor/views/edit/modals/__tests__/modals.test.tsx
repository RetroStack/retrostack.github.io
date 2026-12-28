/**
 * Two of the edit view's modals: snapshots and search.
 *
 * Each is rendered against props rather than through a page, because each takes
 * everything it shows from props - there is no state behind them for a page to
 * own. What is asserted is the behaviour a modal adds on top of its props: a
 * confirmation before a destructive action, a list that switches between two
 * sets of numbers.
 */
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SnapshotsModal } from "../SnapshotsModal";
import { SearchModal } from "../SearchModal";
import type { BinarySnapshot } from "@/tools/binary-editor/lib/storage/snapshots";
import type { SearchQuery } from "@/tools/binary-editor/lib/types";

jest.setTimeout(30_000);

function snapshot(id: string, name: string): BinarySnapshot {
  return {
    id,
    documentId: "doc-1",
    name,
    description: `${name} description`,
    binaryData: "",
    fileSize: 1024,
    createdAt: 1_700_000_000_000,
  } as BinarySnapshot;
}

describe("SnapshotsModal", () => {
  const handlers = {
    onCreateSnapshot: jest.fn(async () => true),
    onRestoreSnapshot: jest.fn(async () => true),
    onDeleteSnapshot: jest.fn(async () => true),
    onDeleteAllSnapshots: jest.fn(async () => true),
    onRenameSnapshot: jest.fn(async () => true),
    onClose: jest.fn(),
  };

  function open(overrides: Partial<React.ComponentProps<typeof SnapshotsModal>> = {}) {
    render(
      <SnapshotsModal
        isOpen
        snapshots={[snapshot("s1", "Before edits"), snapshot("s2", "After edits")]}
        count={2}
        maxSnapshots={10}
        isAtCapacity={false}
        {...handlers}
        {...overrides}
      />,
    );
    return userEvent.setup();
  }

  beforeEach(() => {
    Object.values(handlers).forEach((fn) => fn.mockClear());
  });

  it("lists the snapshots and how many of the allowance are used", () => {
    open();
    expect(screen.getByText("Before edits")).toBeInTheDocument();
    expect(screen.getByText("2 of 10 snapshots used")).toBeInTheDocument();
  });

  it("says so when there are none, rather than showing an empty list", () => {
    open({ snapshots: [], count: 0 });
    expect(screen.getByText("No snapshots yet")).toBeInTheDocument();
  });

  // Escape in the name being edited went on to the dialog, which closed with it.
  it("gives up a rename on Escape, and stays open", async () => {
    const user = open();
    await user.click(screen.getAllByTitle("Rename")[0]);
    const name = screen.getByDisplayValue("Before edits");
    await user.type(name, " and more");

    fireEvent.keyDown(name, { key: "Escape" });

    expect(screen.queryByDisplayValue(/Before edits/)).toBeNull();
    expect(screen.getByText("Before edits")).toBeInTheDocument();
    expect(handlers.onRenameSnapshot).not.toHaveBeenCalled();
    expect(handlers.onClose).not.toHaveBeenCalled();
  });

  it("shows a spinner while loading rather than the empty state", () => {
    open({ snapshots: [], count: 0, loading: true });
    expect(screen.queryByText("No snapshots yet")).not.toBeInTheDocument();
  });

  it("refuses a new snapshot at capacity, and says how to make room", () => {
    open({ isAtCapacity: true, count: 10 });
    expect(screen.getByRole("button", { name: "Maximum Snapshots Reached" })).toBeDisabled();
    expect(screen.getByText("Delete an existing snapshot to create a new one.")).toBeInTheDocument();
  });

  it("creates a snapshot from the form and closes it", async () => {
    const user = open();
    await user.click(screen.getByRole("button", { name: "Create New Snapshot" }));
    await user.type(screen.getByPlaceholderText("Snapshot name"), "Checkpoint");
    await user.click(screen.getByRole("button", { name: "Create Snapshot" }));

    await waitFor(() => expect(handlers.onCreateSnapshot).toHaveBeenCalledWith("Checkpoint", undefined));
    await waitFor(() => expect(screen.queryByPlaceholderText("Snapshot name")).not.toBeInTheDocument());
  });

  it("keeps the form open when the snapshot could not be saved", async () => {
    handlers.onCreateSnapshot.mockResolvedValue(false);
    const user = open();
    await user.click(screen.getByRole("button", { name: "Create New Snapshot" }));
    await user.type(screen.getByPlaceholderText("Snapshot name"), "Checkpoint");
    await user.click(screen.getByRole("button", { name: "Create Snapshot" }));

    await waitFor(() => expect(handlers.onCreateSnapshot).toHaveBeenCalled());
    expect(screen.getByPlaceholderText("Snapshot name")).toBeInTheDocument();
    handlers.onCreateSnapshot.mockResolvedValue(true);
  });

  // The page never handed the dialog the hook's error: snapshots that could not be read showed as "No snapshots yet".
  it("says the snapshots could not be loaded, in place of an empty list, and offers to try again", async () => {
    const onRetry = jest.fn();
    const user = open({ snapshots: [], count: 0, loadError: "Could not load the snapshots: store is unavailable", onRetry });

    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the snapshots: store is unavailable");
    expect(screen.queryByText("No snapshots yet")).toBeNull();
    // Nothing is created in a list that could not be read.
    expect(screen.getByRole("button", { name: "Create New Snapshot" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Try Again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("asks before deleting, and names the snapshot it would delete", async () => {
    const user = open();
    await user.click(within(row("Before edits")).getByTitle("Delete"));

    expect(await screen.findByText(/delete "Before edits"/i)).toBeInTheDocument();
    expect(handlers.onDeleteSnapshot).not.toHaveBeenCalled();
  });

  it("deletes on confirmation", async () => {
    const user = open();
    await user.click(within(row("Before edits")).getByTitle("Delete"));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(handlers.onDeleteSnapshot).toHaveBeenCalledWith("s1"));
  });

  /*
   * The snapshots hook could delete every snapshot of a document, and nothing
   * on the page asked it to: making room meant deleting them one at a time.
   */
  it("offers to delete every snapshot, and asks first, saying how many", async () => {
    const user = open();

    await user.click(screen.getByRole("button", { name: "Delete All" }));

    const question = await screen.findByRole("alertdialog");
    expect(within(question).getByText("Delete All Snapshots")).toBeInTheDocument();
    expect(within(question).getByText(/delete all 2 snapshots\? This action cannot be undone\./i)).toBeInTheDocument();
    expect(handlers.onDeleteAllSnapshots).not.toHaveBeenCalled();
  });

  it("deletes them all on confirmation, and none when the answer is Cancel", async () => {
    const user = open();
    await user.click(screen.getByRole("button", { name: "Delete All" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(handlers.onDeleteAllSnapshots).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete All" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete All" }));

    await waitFor(() => expect(handlers.onDeleteAllSnapshots).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(handlers.onDeleteSnapshot).not.toHaveBeenCalled();
  });

  it("does not offer it with nothing to delete", () => {
    open({ snapshots: [], count: 0 });

    expect(screen.queryByRole("button", { name: "Delete All" })).toBeNull();
  });

  it("restores at once, without a question, and closes once it has", async () => {
    // It used to warn that unsaved changes would be lost. A restore is one
    // edit now, which undo takes back, so there is nothing to warn about.
    const user = open();

    await user.click(within(row("After edits")).getByRole("button", { name: "Restore" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() => expect(handlers.onRestoreSnapshot).toHaveBeenCalledWith("s2"));
    await waitFor(() => expect(handlers.onClose).toHaveBeenCalled());
  });

  it("stays open when the restore did not happen", async () => {
    handlers.onRestoreSnapshot.mockResolvedValue(false);
    const user = open();

    await user.click(within(row("After edits")).getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(handlers.onRestoreSnapshot).toHaveBeenCalled());
    expect(handlers.onClose).not.toHaveBeenCalled();
    handlers.onRestoreSnapshot.mockResolvedValue(true);
  });

  it("renames a snapshot in place", async () => {
    const user = open();
    await user.click(within(row("Before edits")).getByTitle("Rename"));

    const field = screen.getByDisplayValue("Before edits");
    await user.clear(field);
    await user.type(field, "Renamed{Enter}");

    await waitFor(() => expect(handlers.onRenameSnapshot).toHaveBeenCalledWith("s1", "Renamed"));
  });

  it("does not rename when the name was not changed", async () => {
    const user = open();
    await user.click(within(row("Before edits")).getByTitle("Rename"));
    await user.keyboard("{Enter}");

    expect(handlers.onRenameSnapshot).not.toHaveBeenCalled();
  });

  it("abandons a rename on Escape", async () => {
    const user = open();
    await user.click(within(row("Before edits")).getByTitle("Rename"));
    await user.type(screen.getByDisplayValue("Before edits"), "x{Escape}");

    expect(handlers.onRenameSnapshot).not.toHaveBeenCalled();
    expect(screen.getByText("Before edits")).toBeInTheDocument();
  });

  /** The list row carrying a snapshot's name. */
  function row(name: string): HTMLElement {
    const heading = screen.getByText(name);
    const element = heading.closest("div.flex.items-center.gap-3");
    if (!element) throw new Error(`No row around "${name}"`);
    return element as HTMLElement;
  }
});

describe("SearchModal", () => {
  const query: SearchQuery = {
    type: "hex",
    pattern: "",
    caseSensitive: false,
    wholeWord: false,
    direction: "forward",
    wrap: true,
  };
  const onQueryChange = jest.fn();
  const onSearch = jest.fn();

  function open(overrides: Partial<React.ComponentProps<typeof SearchModal>> = {}) {
    render(
      <SearchModal
        isOpen
        onClose={jest.fn()}
        query={query}
        onQueryChange={onQueryChange}
        onSearch={onSearch}
        results={null}
        isSearching={false}
        isValidPattern={false}
        patternProblem={null}
        {...overrides}
      />,
    );
    return userEvent.setup();
  }

  beforeEach(() => {
    onQueryChange.mockClear();
    onSearch.mockClear();
  });

  // "Search Type" and "Pattern" were written over what they name and tied to nothing.
  it("ties Pattern to its field, and names the kinds of search as a group", () => {
    open();

    expect(screen.getByLabelText("Pattern").tagName).toBe("INPUT");
    expect(within(screen.getByRole("group", { name: "Search Type" })).getAllByRole("button").length).toBeGreaterThan(1);
  });

  it("says which kind of search is chosen", () => {
    open({ query: { ...query, type: "text" } });

    const kinds = within(screen.getByRole("group", { name: "Search Type" })).getAllByRole("button");
    expect(kinds.filter((kind) => kind.getAttribute("aria-pressed") === "true").map((kind) => kind.textContent)).toEqual(["Text"]);
    expect(kinds.every((kind) => kind.hasAttribute("aria-pressed"))).toBe(true);
  });

  // Three switches with their words beside them and no name: "switch, off", three times over.
  it("names the switches of a text search by the words beside them", async () => {
    const user = open({ query: { ...query, type: "text" } });

    expect(screen.getAllByRole("switch")).toEqual(["Case sensitive", "Whole word", "Wrap around"].map((name) => screen.getByRole("switch", { name })));

    await user.click(screen.getByRole("switch", { name: "Whole word" }));
    expect(onQueryChange).toHaveBeenCalledWith(expect.objectContaining({ wholeWord: true }));
  });

  it("offers a hex search only the wrap, by name", () => {
    open();

    expect(screen.getAllByRole("switch")).toEqual([screen.getByRole("switch", { name: "Wrap around" })]);
  });

  describe("the searches made before", () => {
    const made: SearchQuery[] = [
      { ...query, type: "text", pattern: "BASIC", caseSensitive: true },
      { ...query, pattern: "FF 00" },
    ];

    it("are offered under the box, each saying what kind of search it was", () => {
      open({ history: made, onClearHistory: jest.fn() });

      const recent = screen.getByRole("group", { name: "Recent searches" });
      expect(within(recent).getAllByRole("button").map((button) => button.textContent)).toEqual(["TextBASIC", "HexFF 00", "Clear"]);
    });

    it("fill the box with the search chosen, as it was made", async () => {
      const user = open({ history: made });

      await user.click(screen.getByRole("button", { name: "Text BASIC" }));

      expect(onQueryChange).toHaveBeenCalledWith({ type: "text", pattern: "BASIC", caseSensitive: true, wholeWord: false });
      // Chosen, not run: Search is still the user's to press.
      expect(onSearch).not.toHaveBeenCalled();
    });

    it("are forgotten with Clear", async () => {
      const onClearHistory = jest.fn();
      const user = open({ history: made, onClearHistory });

      await user.click(within(screen.getByRole("group", { name: "Recent searches" })).getByRole("button", { name: "Clear" }));

      expect(onClearHistory).toHaveBeenCalledTimes(1);
    });

    it("take no room when there are none", () => {
      open({ history: [] });

      expect(screen.queryByRole("group", { name: "Recent searches" })).toBeNull();
    });
  });

  it("offers the three search types and explains the selected one", () => {
    open();
    expect(screen.getByRole("button", { name: "Hex" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Text" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wildcard" })).toBeInTheDocument();
    expect(screen.getByText(/Search for hex bytes/)).toBeInTheDocument();
  });

  it("reports the type change upward rather than holding it itself", async () => {
    const user = open();
    await user.click(screen.getByRole("button", { name: "Wildcard" }));
    expect(onQueryChange).toHaveBeenCalledWith(expect.objectContaining({ type: "wildcard" }));
  });

  it("reports what was typed as the pattern", async () => {
    const user = open();
    await user.type(screen.getByRole("textbox"), "F");
    expect(onQueryChange).toHaveBeenCalledWith(expect.objectContaining({ pattern: "F" }));
  });

  it("summarises the results, including how long the search took", () => {
    open({
      results: {
        query,
        matches: [
          { offset: 0, length: 2 },
          { offset: 8, length: 2 },
        ],
        currentIndex: 0,
        searchTime: 1.25,
        truncated: false,
      },
      isValidPattern: true,
    });

    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("1.3ms")).toBeInTheDocument();
  });
});
