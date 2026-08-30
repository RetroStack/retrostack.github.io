import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FolderTree } from "../FolderTree";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

async function makeFileSystem(paths: string[] = []): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend(), {
    journal: new VfsJournal(createMemoryStorage()),
  });
  await fs.initialize();
  for (const path of paths) await fs.ensureFolder(path);
  return fs;
}

function tree(fs: FileSystem, overrides: Partial<React.ComponentProps<typeof FolderTree>> = {}) {
  return (
    <FolderTree
      selectedPath="/"
      onSelect={jest.fn()}
      expanded={new Set()}
      onToggleExpanded={jest.fn()}
      fs={fs}
      {...overrides}
    />
  );
}

describe("FolderTree", () => {
  it("shows the root's folders and nothing deeper until asked", async () => {
    const fs = await makeFileSystem(["/Songs/Demos", "/Character ROMs"]);

    render(tree(fs));

    expect(screen.getByText("Songs")).toBeInTheDocument();
    expect(screen.getByText("Character ROMs")).toBeInTheDocument();
    expect(screen.queryByText("Demos")).not.toBeInTheDocument();
  });

  it("shows a folder's children once it is expanded", async () => {
    const fs = await makeFileSystem(["/Songs/Demos"]);

    render(tree(fs, { expanded: new Set(["/Songs"]) }));

    expect(screen.getByText("Demos")).toBeInTheDocument();
  });

  it("lists no files, because this is the folder pane", async () => {
    const fs = await makeFileSystem(["/Songs"]);
    await fs.writeFile("/Songs/intro.rsong.json", {
      encoding: "json",
      data: {},
    });

    render(tree(fs));

    expect(screen.queryByText("intro.rsong.json")).not.toBeInTheDocument();
  });

  it("reports the path that was expanded, not the folder's name", async () => {
    const fs = await makeFileSystem(["/Songs/Demos"]);
    const onToggleExpanded = jest.fn();

    render(tree(fs, { onToggleExpanded }));
    await userEvent.click(screen.getByLabelText("Expand Songs"));

    expect(onToggleExpanded).toHaveBeenCalledWith("/Songs");
  });

  it("reports a nested selection by its full path", async () => {
    const fs = await makeFileSystem(["/Songs/Demos"]);
    const onSelect = jest.fn();

    render(tree(fs, { expanded: new Set(["/Songs"]), onSelect }));
    await userEvent.click(screen.getByText("Demos"));

    expect(onSelect).toHaveBeenCalledWith("/Songs/Demos");
  });

  it("offers no arrow on a folder with nothing beneath it", async () => {
    const fs = await makeFileSystem(["/Songs"]);

    render(tree(fs));

    expect(screen.queryByLabelText(/Expand Songs/)).not.toBeInTheDocument();
  });

  it("says collapse once a folder is open", async () => {
    const fs = await makeFileSystem(["/Songs/Demos"]);

    render(tree(fs, { expanded: new Set(["/Songs"]) }));

    expect(screen.getByLabelText("Collapse Songs")).toBeInTheDocument();
  });

  it("keeps the root open, since collapsing it would empty the pane", async () => {
    const fs = await makeFileSystem(["/Songs"]);

    render(tree(fs, { expanded: new Set() }));

    expect(screen.getByText("Songs")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Collapse Files/)).not.toBeInTheDocument();
  });

  it("marks the selected folder for assistive technology", async () => {
    const fs = await makeFileSystem(["/Songs"]);

    render(tree(fs, { selectedPath: "/Songs" }));

    // The root's treeitem contains this one, so ask the row itself rather than
    // the first ancestor whose text happens to mention it.
    expect(screen.getByText("Songs").closest('[role="treeitem"]')).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("takes the root's name from the caller", async () => {
    const fs = await makeFileSystem();
    render(tree(fs, { rootLabel: "All files" }));
    expect(screen.getByText("All files")).toBeInTheDocument();
  });

  it("picks up a folder created elsewhere, without being told to re-read", async () => {
    const fs = await makeFileSystem();
    render(tree(fs));
    expect(screen.queryByText("Later")).not.toBeInTheDocument();

    await act(async () => {
      await fs.createFolder("/Later");
    });

    expect(screen.getByText("Later")).toBeInTheDocument();
  });
});
