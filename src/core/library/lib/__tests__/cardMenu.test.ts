/**
 * buildLibraryCardMenu: the one order every library card's menu has, and
 * what each card may leave out of it or rename.
 */
import { buildLibraryCardMenu, type LibraryCardMenuHandlers } from "../cardMenu";

const all = (): Required<LibraryCardMenuHandlers> => ({
  onTogglePinned: jest.fn(),
  onEdit: jest.fn(),
  onRename: jest.fn(),
  onEditMetadata: jest.fn(),
  onExport: jest.fn(),
  onDuplicate: jest.fn(),
  onDelete: jest.fn(),
});
const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe("buildLibraryCardMenu", () => {
  it("offers everything, in the one order, when everything is given and allowed", () => {
    const menu = buildLibraryCardMenu({ handlers: all() });

    expect(ids(menu)).toEqual(["pin", "edit", "rename", "edit-metadata", "export", "duplicate", "delete"]);
    expect(menu.map((item) => item.label)).toEqual(["Pin to top", "Edit", "Rename", "Edit Metadata", "Export", "Duplicate", "Delete"]);
    expect(menu.filter((item) => item.variant === "danger").map((item) => item.id)).toEqual(["delete"]);
  });

  it("calls each item's own handler", () => {
    const handlers = all();
    const menu = buildLibraryCardMenu({ handlers });

    for (const item of menu) item.onClick();

    for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalledTimes(1);
  });

  it("says Unpin of an item that is pinned", () => {
    expect(buildLibraryCardMenu({ isPinned: true, handlers: all() })[0]).toMatchObject({ id: "pin", label: "Unpin" });
  });

  it("offers nothing there is no handler for", () => {
    const { onEdit, onExport } = all();

    expect(ids(buildLibraryCardMenu({ handlers: { onEdit, onExport } }))).toEqual(["edit", "export"]);
    expect(buildLibraryCardMenu({ handlers: {} })).toEqual([]);
  });

  it("leaves out what the item may not have done to it", () => {
    expect(ids(buildLibraryCardMenu({ canPin: false, handlers: all() }))).not.toContain("pin");
    // Its name and its details go together.
    expect(ids(buildLibraryCardMenu({ canEditDetails: false, handlers: all() }))).toEqual(["pin", "edit", "export", "duplicate", "delete"]);
    expect(ids(buildLibraryCardMenu({ canDelete: false, handlers: all() }))).not.toContain("delete");
  });

  it("takes a tool's own words for opening and copying", () => {
    const menu = buildLibraryCardMenu({ handlers: all(), labels: { edit: "Open", duplicate: "Duplicate as Binary" } });

    expect(menu.find((item) => item.id === "edit")?.label).toBe("Open");
    expect(menu.find((item) => item.id === "duplicate")?.label).toBe("Duplicate as Binary");
  });

  it("puts a tool's extra items straight after the one that opens the item", () => {
    const extra = { id: "open-character-editor", label: "Open in Character Editor", onClick: jest.fn() };

    expect(ids(buildLibraryCardMenu({ handlers: all(), extraAfterEdit: [extra] })).slice(0, 4)).toEqual(["pin", "edit", "open-character-editor", "rename"]);
    // With nothing to open the item, they come first.
    expect(ids(buildLibraryCardMenu({ handlers: {}, extraAfterEdit: [extra] }))).toEqual(["open-character-editor"]);
  });

  it("keeps Rename and Delete of a locked item, disabled and saying why, and leaves the rest as they are", () => {
    const menu = buildLibraryCardMenu({ handlers: all(), renameAndDelete: { disabled: true, title: "Locked in Files" } });

    expect(menu.filter((item) => item.disabled).map((item) => item.id)).toEqual(["rename", "delete"]);
    expect(menu.find((item) => item.id === "rename")?.title).toBe("Locked in Files");
    expect(menu.find((item) => item.id === "edit-metadata")?.disabled).toBeUndefined();
  });
});
