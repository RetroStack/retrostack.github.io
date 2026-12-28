/**
 * What a character set's card offers in its menu, for each kind of set.
 */
import { cleanup, render } from "@testing-library/react";
import { choose, handlers, offered } from "@/core/library/lib/__tests__/cardMenuTestKit";
import { LOCKED_ITEM_HINT } from "@/core/library/lib/lockedItems";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetMetadata } from "@/tools/character-editor/lib/types";
import { LibraryCard, LibraryCardCompact } from "../LibraryCard";
import { LibraryGrid } from "../LibraryGrid";

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

function menuOf(metadata: Partial<CharacterSetMetadata>, given: Partial<ReturnType<typeof handlers>> = handlers()) {
  render(<LibraryCard characterSet={createMockSerializedCharacterSet({ metadata })} {...given} />);
  const items = offered();
  cleanup();
  return items;
}

describe("a character set card's menu", () => {
  it("offers everything for a set of the user's own, in this order", () => {
    expect(menuOf({ isBuiltIn: false, isPinned: false })).toEqual([
      { label: "Pin to top" },
      { label: "Edit" },
      { label: "Rename" },
      { label: "Edit Metadata" },
      { label: "Export" },
      { label: "Duplicate" },
      { label: "Delete", danger: true },
    ]);
  });

  it("offers to unpin a pinned set", () => {
    expect(menuOf({ isPinned: true })[0]).toEqual({ label: "Unpin" });
  });

  it("leaves out what a built-in set cannot have done to it", () => {
    expect(menuOf({ isBuiltIn: true }).map((item) => item.label)).toEqual(["Pin to top", "Edit", "Export", "Duplicate"]);
  });

  it("shows Rename and Delete of a set locked in Files, disabled, with where to unlock it", () => {
    const items = menuOf({ isBuiltIn: false, isLocked: true });

    // A disabled Delete is greyed like any disabled item, not red. Details are not the file's name: they stay open to change.
    expect(items).toEqual([
      { label: "Pin to top" },
      { label: "Edit" },
      { label: "Rename", disabled: true, title: LOCKED_ITEM_HINT },
      { label: "Edit Metadata" },
      { label: "Export" },
      { label: "Duplicate" },
      { label: "Delete", disabled: true, title: LOCKED_ITEM_HINT },
    ]);
  });

  it("offers only what it was given a handler for", () => {
    const { onEdit, onExport } = handlers();

    expect(menuOf({}, { onEdit, onExport }).map((item) => item.label)).toEqual(["Edit", "Export"]);
    expect(menuOf({}, {})).toEqual([]);
  });

  it("calls the handler of the item chosen", () => {
    const given = handlers();
    render(<LibraryCard characterSet={createMockSerializedCharacterSet({ metadata: { isBuiltIn: false } })} {...given} />);

    choose("Duplicate");
    choose("Delete");

    expect(given.onDuplicate).toHaveBeenCalledTimes(1);
    expect(given.onDelete).toHaveBeenCalledTimes(1);
    expect(given.onRename).not.toHaveBeenCalled();
  });
});

/*
 * The library's list view. A row could be opened, pinned and deleted; to
 * rename a set, change its details, export or duplicate it, the view had to
 * be switched to the grid.
 */
describe("a character set's row in the list", () => {
  function rowMenuOf(metadata: Partial<CharacterSetMetadata>, given: Partial<ReturnType<typeof handlers>> = handlers()) {
    render(<LibraryCardCompact characterSet={createMockSerializedCharacterSet({ metadata })} {...given} />);
    const items = offered();
    cleanup();
    return items;
  }

  it("offers what its card offers and the row itself does not: its own buttons open, pin and delete", () => {
    expect(rowMenuOf({ isBuiltIn: false })).toEqual([{ label: "Rename" }, { label: "Edit Metadata" }, { label: "Export" }, { label: "Duplicate" }]);
  });

  it("leaves out what a built-in set cannot have done to it", () => {
    expect(rowMenuOf({ isBuiltIn: true }).map((item) => item.label)).toEqual(["Export", "Duplicate"]);
  });

  it("shows Rename of a set locked in Files, disabled, with where to unlock it", () => {
    expect(rowMenuOf({ isBuiltIn: false, isLocked: true })[0]).toEqual({ label: "Rename", disabled: true, title: LOCKED_ITEM_HINT });
  });

  it("has no menu where it is given nothing to offer, as a row in a dialog that picks a set", () => {
    expect(rowMenuOf({}, { onDelete: jest.fn(), onTogglePinned: jest.fn() })).toEqual([]);
  });

  it("calls the handler of the item chosen, and does not open the set", () => {
    const given = { ...handlers(), onClick: jest.fn() };
    render(<LibraryCardCompact characterSet={createMockSerializedCharacterSet({ metadata: { isBuiltIn: false } })} {...given} />);

    choose("Rename");
    choose("Export");

    expect(given.onRename).toHaveBeenCalledTimes(1);
    expect(given.onExport).toHaveBeenCalledTimes(1);
    expect(given.onDuplicate).not.toHaveBeenCalled();
    expect(given.onClick).not.toHaveBeenCalled();
  });

  it("is what the library's list view draws, each row with its set's id", () => {
    const given = handlers();
    const sets = [
      createMockSerializedCharacterSet({ metadata: { id: "one", name: "One", isBuiltIn: false } }),
      createMockSerializedCharacterSet({ metadata: { id: "two", name: "Two", isBuiltIn: false } }),
    ];
    render(<LibraryGrid characterSets={sets} viewMode="list" {...given} />);

    choose("Duplicate", /^Two actions$/);
    choose("Edit Metadata", /^One actions$/);

    expect(given.onDuplicate).toHaveBeenCalledWith("two");
    expect(given.onEditMetadata).toHaveBeenCalledWith("one");
    expect(given.onEdit).not.toHaveBeenCalled();
  });
});
