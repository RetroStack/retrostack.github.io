/**
 * What a character set's card offers in its menu, for each kind of set.
 */
import { cleanup, render } from "@testing-library/react";
import { choose, handlers, offered } from "@/core/library/lib/__tests__/cardMenuTestKit";
import { LOCKED_ITEM_HINT } from "@/core/library/lib/lockedItems";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetMetadata } from "@/tools/character-editor/lib/types";
import { LibraryCard } from "../LibraryCard";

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
