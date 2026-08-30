import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VfsFileList } from "../VfsFileList";
import type { VfsNode } from "@/core/vfs/lib/types";

function node(overrides: Partial<VfsNode> = {}): VfsNode {
  return {
    id: "n1",
    parentId: "root",
    kind: "file",
    name: "chargen.chr",
    path: "/Character ROMs/chargen.chr",
    ext: "chr",
    typeId: "character-rom",
    toolId: "character-editor",
    size: 2048,
    createdAt: 1,
    updatedAt: 2,
    readOnly: false,
    locked: false,
    origin: "user",
    builtinKey: "",
    builtinVersion: 0,
    isPinned: false,
    tags: [],
    facets: {},
    ...overrides,
  };
}

describe("VfsFileList", () => {
  it("says the folder is empty rather than showing a bare frame", () => {
    render(<VfsFileList nodes={[]} />);
    expect(screen.getByText("This folder is empty.")).toBeInTheDocument();
  });

  it("lets a caller say why it is empty, since a filter is not the same as a folder", () => {
    render(<VfsFileList nodes={[]} emptyMessage="No songs match that filter." />);
    expect(screen.getByText("No songs match that filter.")).toBeInTheDocument();
  });

  it("names each file and what kind it is", () => {
    render(<VfsFileList nodes={[node()]} />);

    expect(screen.getByText("chargen.chr")).toBeInTheDocument();
    expect(screen.getByText("Character ROM")).toBeInTheDocument();
  });

  it("says a file is unrecognised rather than leaving the kind blank", () => {
    render(<VfsFileList nodes={[node({ typeId: "" })]} />);
    expect(screen.getByText("Unrecognised")).toBeInTheDocument();
  });

  it("shows a size for files and none for folders", () => {
    render(
      <VfsFileList
        nodes={[
          node(),
          node({
            id: "n2",
            kind: "folder",
            name: "Demos",
            size: 0,
            typeId: "",
          }),
        ]}
      />,
    );

    expect(screen.getByText("2 KB")).toBeInTheDocument();
    expect(screen.getByText("Folder")).toBeInTheDocument();
  });

  it("selects on a single click and activates on a double", async () => {
    const onSelect = jest.fn();
    const onActivate = jest.fn();
    render(<VfsFileList nodes={[node()]} onSelect={onSelect} onActivate={onActivate} />);

    const row = screen.getByRole("option");
    await userEvent.click(row);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
    expect(onActivate).not.toHaveBeenCalled();

    await userEvent.dblClick(row);
    expect(onActivate).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
  });

  it("activates on Enter, which is what a double click means to the keyboard", async () => {
    const onActivate = jest.fn();
    render(<VfsFileList nodes={[node()]} onActivate={onActivate} />);

    screen.getByRole("option").focus();
    await userEvent.keyboard("{Enter}");

    expect(onActivate).toHaveBeenCalledWith(expect.objectContaining({ id: "n1" }));
  });

  it("marks the selected row for assistive technology, not only in colour", () => {
    render(<VfsFileList nodes={[node(), node({ id: "n2", name: "other.chr" })]} selectedId="n2" />);

    const [first, second] = screen.getAllByRole("option");
    expect(first).toHaveAttribute("aria-selected", "false");
    expect(second).toHaveAttribute("aria-selected", "true");
  });

  it("survives having no handlers at all, which a read-only listing has", async () => {
    render(<VfsFileList nodes={[node()]} />);
    await userEvent.dblClick(screen.getByRole("option"));
    expect(screen.getByText("chargen.chr")).toBeInTheDocument();
  });

  describe("badges", () => {
    it("calls bundled content built-in, since read-only cannot be cleared", () => {
      render(<VfsFileList nodes={[node({ readOnly: true, origin: "builtin" })]} />);
      expect(screen.getByText("Built-in")).toBeInTheDocument();
      expect(screen.queryByText("Locked")).not.toBeInTheDocument();
    });

    it("calls the user's own guard locked, since one toggle clears it", () => {
      render(<VfsFileList nodes={[node({ locked: true })]} />);
      expect(screen.getByText("Locked")).toBeInTheDocument();
    });

    it("does not stack locked on top of built-in, which would suggest two switches", () => {
      render(<VfsFileList nodes={[node({ readOnly: true, locked: true })]} />);
      expect(screen.getByText("Built-in")).toBeInTheDocument();
      expect(screen.queryByText("Locked")).not.toBeInTheDocument();
    });

    it("marks a pinned file", () => {
      render(<VfsFileList nodes={[node({ isPinned: true })]} />);
      expect(screen.getByLabelText("Pinned")).toBeInTheDocument();
    });
  });

  describe("across folders", () => {
    it("shows where a file lives when the listing spans folders", () => {
      render(<VfsFileList nodes={[node()]} showPath />);
      expect(screen.getByText(/Character ROMs/)).toBeInTheDocument();
    });

    it("omits the folder for a file at the root, where it would say nothing", () => {
      render(<VfsFileList nodes={[node({ path: "/loose.chr" })]} showPath />);
      expect(screen.getByText("Character ROM")).toBeInTheDocument();
      expect(screen.queryByText(/·/)).not.toBeInTheDocument();
    });

    it("stays quiet about the folder in an ordinary listing", () => {
      render(<VfsFileList nodes={[node()]} />);
      expect(screen.queryByText(/Character ROMs/)).not.toBeInTheDocument();
    });
  });
});
