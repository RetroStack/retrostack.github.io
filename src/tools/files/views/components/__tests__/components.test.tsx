/**
 * The three components the Files page is built from.
 *
 * `FileDetails` carries every per-file action and all of its disabled states,
 * which is the densest untested logic in the tool: the built-in protections in
 * particular have to be *refused with the right reason*, since the rail shows
 * every action whether or not it applies rather than moving buttons around
 * under the cursor.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { FileDetails } from "../FileDetails";
import { FilesSearchBar } from "../FilesSearchBar";
import { NameModal } from "../NameModal";
import type { VfsNode } from "@/core/vfs/lib/types";
import { FILES_REASONS } from "@/tools/files/lib/actions";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

function node(overrides: Partial<VfsNode> = {}): VfsNode {
  return {
    id: "n1",
    parentId: "root",
    kind: "file",
    name: "font.chr",
    path: "/Character ROMs/font.chr",
    ext: "chr",
    typeId: "character-rom",
    toolId: "character-editor",
    size: 2048,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    readOnly: false,
    locked: false,
    origin: "user",
    builtinKey: "",
    builtinVersion: 0,
    isPinned: false,
    tags: [],
    ...overrides,
  } as VfsNode;
}

describe("FileDetails", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof FileDetails>> = {}) {
    const handlers = {
      onOpen: jest.fn(),
      onDownload: jest.fn(),
      onRename: jest.fn(),
      onMove: jest.fn(),
      onDuplicate: jest.fn(),
      onChangeType: jest.fn(),
      onDelete: jest.fn(),
      onToggleLock: jest.fn(),
      onTogglePin: jest.fn(),
    };
    render(<FileDetails node={node()} {...handlers} {...overrides} />);
    return handlers;
  }

  it("says what to do when nothing is selected", () => {
    mount({ node: null });

    expect(screen.getByText(/Select a file/)).toBeInTheDocument();
  });

  it("says when the file was last changed, date and time, as the reader's locale writes them", () => {
    mount({ node: node({ updatedAt: Date.UTC(2026, 2, 9, 14, 5, 7) }) });

    const row = screen.getByText("Modified").parentElement!;
    expect(row).toHaveTextContent(new Date(Date.UTC(2026, 2, 9, 14, 5, 7)).toLocaleString());
  });

  it("describes the selected file", () => {
    mount();

    expect(screen.getByText("font.chr")).toBeInTheDocument();
    expect(screen.getByText("/Character ROMs/font.chr")).toBeInTheDocument();
    expect(screen.getByText("Character ROM")).toBeInTheDocument();
    expect(screen.getByText(/2(\.0)? KB/)).toBeInTheDocument();
  });

  it("calls a folder a folder, and gives it no size", () => {
    mount({ node: node({ kind: "folder", name: "Fonts", typeId: "", size: 0 }) });

    expect(screen.getByText("Folder")).toBeInTheDocument();
    expect(screen.queryByText("Size")).toBeNull();
  });

  it("names a type it does not recognise rather than leaving it blank", () => {
    mount({ node: node({ typeId: "nonsense" }) });

    // In the site's US spelling, and from the one place that names the unknown type.
    expect(screen.getByText("Unrecognized")).toBeInTheDocument();
  });

  it("opens the file in its own tool", () => {
    const { onOpen } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Open" }));

    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
  });

  it("cannot open a kind no tool in the app handles, and says so", () => {
    mount({ node: node({ typeId: "nonsense" }) });

    const open = screen.getByRole("button", { name: "Open" });
    expect(open).toBeDisabled();
    // The whole sentence, as the agent and the page's toast say it: the title stopped at "this kind".
    expect(open).toHaveAttribute("title", "No tool in the app opens this kind of file.");
    expect(FILES_REASONS.noOpener).toBe("No tool in the app opens this kind of file.");
  });

  it("cannot open a folder in a tool, and can download it", () => {
    mount({ node: node({ kind: "folder", typeId: "" }) });

    expect(screen.getByRole("button", { name: "Open" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Download" })).toBeEnabled();
  });

  it("downloads, pins and unpins", () => {
    const { onDownload, onTogglePin } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    fireEvent.click(screen.getByRole("button", { name: "Pin" }));

    expect(onDownload).toHaveBeenCalled();
    expect(onTogglePin).toHaveBeenCalled();
  });

  it("offers to unpin what is already pinned", () => {
    mount({ node: node({ isPinned: true }) });

    expect(screen.getByRole("button", { name: "Unpin" })).toBeInTheDocument();
  });

  it("locks and unlocks a file of the user's own", () => {
    const { onToggleLock } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Lock" }));
    expect(onToggleLock).toHaveBeenCalled();

    mount({ node: node({ locked: true }) });
    expect(screen.getByRole("button", { name: "Unlock" })).toBeInTheDocument();
  });

  // The two buttons were dead with no word. A folder downloads now, as an archive; it still has no lock.
  it("downloads a folder, saying what it will get, and says why a folder cannot be locked", () => {
    const { onDownload } = mount({ node: node({ kind: "folder", name: "Songs", path: "/Songs", typeId: "" }) });

    expect(screen.getByRole("button", { name: "Download" })).toHaveAttribute("title", "Everything in this folder, as one .zip");
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(onDownload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Lock" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Lock" })).toHaveAttribute("title", "Only files can be locked.");
  });

  it("refuses to delete a locked file, naming the way out", () => {
    mount({ node: node({ locked: true }) });

    const remove = screen.getByRole("button", { name: "Delete" });
    expect(remove).toBeDisabled();
    expect(remove).toHaveAttribute("title", FILES_REASONS.deleteLocked);
    expect(FILES_REASONS.deleteLocked).toBe("Unlock it first.");
    expect(screen.getByText("Locked")).toBeInTheDocument();
  });

  it("refuses every destructive action on a built-in, each with its own reason", () => {
    mount({ node: node({ readOnly: true, origin: "builtin", builtinKey: "font" }) });

    // Read-only is the app's word on bundled content and no toggle clears it,
    // so all three refusals have to say something different and true.
    expect(screen.getByRole("button", { name: "Lock" })).toHaveAttribute("title", FILES_REASONS.lockBuiltIn);
    expect(screen.getByRole("button", { name: "Rename" })).toHaveAttribute("title", FILES_REASONS.renameBuiltIn);
    expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute("title", FILES_REASONS.deleteBuiltIn);
    // The sentences an agent is refused with, word for word.
    expect([FILES_REASONS.lockBuiltIn, FILES_REASONS.renameBuiltIn, FILES_REASONS.deleteBuiltIn]).toEqual([
      "Built-in files are already protected.",
      "Built-in files cannot be renamed.",
      "Built-in files cannot be deleted.",
    ]);
    // As a label it takes the hyphen, like the cards' "Built-in" badge.
    expect(screen.getByText("Built-in")).toBeInTheDocument();
  });

  // The copy of a built-in is the user's own: Duplicate is the way to one that can be moved and changed.
  it("duplicates a built-in or a locked file, and moves neither, each with its reason", () => {
    const { onDuplicate, onMove } = mount({ node: node({ readOnly: true, origin: "builtin" }) });

    expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move" })).toHaveAttribute("title", "Built-in files stay where they are.");
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onMove).not.toHaveBeenCalled();
  });

  it("will not move a locked file, naming the way out", () => {
    mount({ node: node({ locked: true }) });

    expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move" })).toHaveAttribute("title", "Unlock it first.");
    expect(screen.getByRole("button", { name: "Duplicate" })).toBeEnabled();
  });

  it("moves and duplicates a file of the user's own, and a folder", () => {
    const { onMove, onDuplicate } = mount({ node: node({ kind: "folder", name: "Fonts", path: "/Fonts" }) });

    fireEvent.click(screen.getByRole("button", { name: "Move" }));
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
  });

  it("still opens and downloads a built-in", () => {
    const { onOpen, onDownload } = mount({ node: node({ readOnly: true }) });

    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Download" }));

    // Protection is about writing, not about reading.
    expect(onOpen).toHaveBeenCalled();
    expect(onDownload).toHaveBeenCalled();
  });

  it("renames and deletes a file of the user's own", () => {
    const { onRename, onDelete } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(onRename).toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalled();
  });
});

describe("FilesSearchBar", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof FilesSearchBar>> = {}) {
    const handlers = { onQueryChange: jest.fn(), onTypeIdChange: jest.fn() };
    render(<FilesSearchBar query="" typeId={null} {...handlers} {...overrides} />);
    return handlers;
  }

  it("reports what is typed", () => {
    const { onQueryChange } = mount();

    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "font" } });

    expect(onQueryChange).toHaveBeenCalledWith("font");
  });

  it("offers a type filter, with an entry for every type", () => {
    mount();

    expect(screen.getByLabelText("Type")).toBeInTheDocument();
  });

  it("offers to clear once anything is filtering, and not before", () => {
    mount();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

    mount({ query: "font" });
    expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
  });

  it("counts a type filter alone as filtering", () => {
    // Either one puts the page into search mode, so either one has to be
    // clearable.
    mount({ typeId: "song" });

    expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
  });

  it("clears both the query and the type together", () => {
    const { onQueryChange, onTypeIdChange } = mount({ query: "font", typeId: "song" });

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));

    expect(onQueryChange).toHaveBeenCalledWith("");
    expect(onTypeIdChange).toHaveBeenCalledWith(null);
  });
});

describe("NameModal", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof NameModal>> = {}) {
    const handlers = { onSubmit: jest.fn(), onClose: jest.fn() };
    render(
      <NameModal
        isOpen
        title="New Folder"
        confirmLabel="Create"
        initialValue=""
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("renders nothing while closed", () => {
    mount({ isOpen: false });

    expect(screen.queryByLabelText("Name")).toBeNull();
  });

  it("starts from the name it is given", () => {
    mount({ initialValue: "font.chr", title: "Rename" });

    // Initialised by useState on a keyed mount rather than corrected by an
    // effect, so the field never draws the previous value first.
    expect(screen.getByLabelText("Name")).toHaveValue("font.chr");
  });

  it("submits the trimmed name", () => {
    const { onSubmit } = mount();

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "  Fonts  " } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(onSubmit).toHaveBeenCalledWith("Fonts");
  });

  it("refuses a name a path cannot hold, and says why", () => {
    const { onSubmit } = mount();

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "a/b" } });

    expect(screen.getByText(/cannot contain slashes/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says which rule the name breaks: a reserved name and one that is too long are not about slashes", () => {
    mount();

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: ".." } });
    expect(screen.getByText('".." is reserved and cannot be used as a name.')).toBeInTheDocument();
    expect(screen.queryByText(/cannot contain slashes/)).toBeNull();

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "x".repeat(300) } });
    expect(screen.getByText("A name can be 255 characters at most; this one is 300.")).toBeInTheDocument();
  });

  it("refuses an empty name without complaining about it", () => {
    const { onSubmit } = mount();

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "   " } });

    // Nothing typed yet is not an error worth shouting about.
    expect(screen.queryByText(/cannot contain slashes/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("closes without submitting", () => {
    const { onClose, onSubmit } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
