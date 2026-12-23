/**
 * The editor's four live modals, plus one that nothing opens.
 *
 * Each is rendered against props rather than through a page, because each takes
 * everything it shows from props - there is no state behind them for a page to
 * own. What is asserted is the behaviour a modal adds on top of its props: a
 * confirmation before a destructive action, a form that resets, a list that
 * switches between two sets of numbers.
 */
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

import { fireEvent, act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { execFileSync } from "node:child_process";
import { SnapshotsModal } from "../SnapshotsModal";
import { SearchModal } from "../SearchModal";
import { MetadataEditModal } from "../MetadataEditModal";
import { ChecksumModal } from "../ChecksumModal";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { BinarySnapshot } from "@/tools/binary-editor/lib/storage/snapshots";
import type { BinaryDocumentMetadata, SearchQuery } from "@/tools/binary-editor/lib/types";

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
        {...overrides}
      />,
    );
    return userEvent.setup();
  }

  beforeEach(() => {
    onQueryChange.mockClear();
    onSearch.mockClear();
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
      },
      isValidPattern: true,
    });

    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("1.3ms")).toBeInTheDocument();
  });
});

describe("MetadataEditModal", () => {
  const metadata: BinaryDocumentMetadata = {
    id: "doc-1",
    name: "Kernal",
    fileName: "kernal.bin",
    fileSize: 8192,
    origin: "uploaded",
    createdAt: 0,
    updatedAt: 0,
    description: "The C64 kernal",
    manufacturer: "Commodore",
  };
  const onSave = jest.fn();
  const onClose = jest.fn();

  function open(overrides: Partial<React.ComponentProps<typeof MetadataEditModal>> = {}) {
    render(<MetadataEditModal isOpen onClose={onClose} metadata={metadata} onSave={onSave} {...overrides} />);
    return userEvent.setup();
  }

  beforeEach(() => {
    onSave.mockClear();
    onClose.mockClear();
  });

  it("opens on the document's current values", () => {
    open();
    expect(screen.getByDisplayValue("Kernal")).toBeInTheDocument();
    expect(screen.getByDisplayValue("The C64 kernal")).toBeInTheDocument();
  });

  it("renders nothing without metadata to edit", () => {
    open({ metadata: null });
    expect(screen.queryByDisplayValue("Kernal")).not.toBeInTheDocument();
  });

  it("hands back the whole metadata object, with the edit applied", async () => {
    const user = open();
    const field = screen.getByDisplayValue("Kernal");
    await user.clear(field);
    await user.type(field, "Kernal v2");

    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: "doc-1", name: "Kernal v2" }));
  });

  it("says so when the details could not be stored, and keeps what was typed", async () => {
    // The save was not waited for: a write that failed was an unhandled
    // rejection, and the page said "Metadata saved" regardless.
    onSave.mockRejectedValueOnce(new Error("The storage is full."));
    const user = open();
    const field = screen.getByDisplayValue("Kernal");
    await user.clear(field);
    await user.type(field, "Kernal v2");

    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the document details: The storage is full.");
    expect(screen.getByDisplayValue("Kernal v2")).toBeInTheDocument();
    // And it can be tried again.
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("cannot be confirmed twice while the save it asked for is running", async () => {
    let finish!: () => void;
    onSave.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const user = open();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    await act(async () => finish());
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe("ChecksumModal", () => {
  it("is not reachable from anywhere in the app", () => {
    /*
     * The modal is complete and unwired: no page imports it, no JSX renders it.
     * This assertion is what turns that from a comment into a fact - it goes
     * red the day someone wires it up, which is exactly when the tests below
     * start mattering. Without it they would be sixty-four statements of
     * coverage over code no user can reach.
     */
    const hits = execFileSync(
      "git",
      ["grep", "-l", "-E", "ChecksumModal", "--", "src/"],
      { encoding: "utf8" },
    )
      .split("\n")
      .filter(Boolean)
      .filter((path) => !path.includes("__tests__/"))
      .filter((path) => !path.endsWith("components/modals/ChecksumModal.tsx"));

    expect(hits).toEqual([]);
  });

  it("calculates the whole file's checksums", async () => {
    render(<ChecksumModal isOpen onClose={jest.fn()} data={ramp(64)} fileName="kernal.bin" />);

    expect(screen.getByText("kernal.bin")).toBeInTheDocument();
    // Real WebCrypto, installed by jest.setup - so these are the true digests.
    await waitFor(() => expect(screen.queryAllByText("Calculating...")).toHaveLength(0));
    expect(screen.getByText(/^[0-9a-fA-F]{64}$/)).toBeInTheDocument();
  });

  it("opens on the selection when there is one, and can switch back to the file", async () => {
    const user = userEvent.setup();
    render(
      <ChecksumModal
        isOpen
        onClose={jest.fn()}
        data={ramp(64)}
        selection={{ start: 0, end: 15, anchor: 0 }}
        fileName="kernal.bin"
      />,
    );

    // Sixteen bytes, not sixty-four: an open selection is what the user is
    // asking about.
    expect(await screen.findByText("Selection")).toBeInTheDocument();
    expect(screen.getByText("(16 bytes)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Entire File" }));

    await waitFor(() => expect(screen.getByText("kernal.bin")).toBeInTheDocument());
  });

  it("offers no selection tab without a selection", () => {
    render(<ChecksumModal isOpen onClose={jest.fn()} data={ramp(64)} />);
    expect(screen.queryByRole("button", { name: "Entire File" })).not.toBeInTheDocument();
  });
});
