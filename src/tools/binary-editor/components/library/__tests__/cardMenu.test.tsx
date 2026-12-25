/**
 * What a binary document's card offers in its menu: for a document of the
 * user's, for a built-in one, and for a character ROM, which belongs to the
 * Character ROM Editor and is only looked at from here.
 */
import { cleanup, render } from "@testing-library/react";
import { choose, handlers, offered } from "@/core/library/lib/__tests__/cardMenuTestKit";
import { createSerializedDocument } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";
import { LibraryCard } from "../LibraryCard";

const all = () => ({ ...handlers(), onOpenInCharacterEditor: jest.fn() });
const CHARACTER_ROM: Partial<BinaryDocumentMetadata> = { id: "char-set-1", linkedCharacterSetId: "set-1", origin: "character-editor" };

function menuOf(metadata: Partial<BinaryDocumentMetadata>, given: Partial<ReturnType<typeof all>> = all()) {
  render(<LibraryCard document={createSerializedDocument("kernal", metadata)} {...given} />);
  const items = offered();
  cleanup();
  return items;
}

describe("a binary document card's menu", () => {
  it("offers everything for a document of the user's own, in this order", () => {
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

  it("offers to unpin a pinned document", () => {
    expect(menuOf({ isPinned: true })[0]).toEqual({ label: "Unpin" });
  });

  it("keeps Delete for a built-in document, and leaves out its name and details", () => {
    expect(menuOf({ isBuiltIn: true }).map((item) => item.label)).toEqual(["Pin to top", "Edit", "Export", "Duplicate", "Delete"]);
  });

  it("says what each thing does to a character ROM, and offers the editor it belongs to", () => {
    // No pin, name, details or delete: those are the character set's, in its own editor.
    expect(menuOf(CHARACTER_ROM)).toEqual([
      { label: "Edit as Binary" },
      { label: "Open in Character ROM Editor" },
      { label: "Export" },
      { label: "Duplicate as Binary" },
    ]);
  });

  it("does not offer the Character Editor for a document that is not a character ROM, or without a way to open it", () => {
    expect(menuOf({}).map((item) => item.label)).not.toContain("Open in Character ROM Editor");
    expect(menuOf(CHARACTER_ROM, handlers()).map((item) => item.label)).toEqual(["Edit as Binary", "Export", "Duplicate as Binary"]);
  });

  it("offers only what it was given a handler for", () => {
    const { onEdit, onExport } = handlers();

    expect(menuOf({}, { onEdit, onExport }).map((item) => item.label)).toEqual(["Edit", "Export"]);
    expect(menuOf({}, {})).toEqual([]);
  });

  it("calls the handler of the item chosen", () => {
    const given = all();
    render(<LibraryCard document={createSerializedDocument("font", CHARACTER_ROM)} {...given} />);

    choose("Open in Character ROM Editor");
    choose("Duplicate as Binary");

    expect(given.onOpenInCharacterEditor).toHaveBeenCalledTimes(1);
    expect(given.onDuplicate).toHaveBeenCalledTimes(1);
    expect(given.onEdit).not.toHaveBeenCalled();
  });
});
