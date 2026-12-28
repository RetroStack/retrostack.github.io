import { act, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DocumentFileBar } from "../DocumentFileBar";
import { useVfsDocument, type UseVfsDocumentResult } from "@/core/vfs/hooks/useVfsDocument";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";

const TYPE = "song";

async function makeFileSystem(): Promise<FileSystem> {
  const fs = await createMemoryFileSystem();
  await fs.ensureFolder("/Songs");
  await fs.writeFile(
    "/Songs/intro.rsong.json",
    { encoding: "json", data: { bpm: 120 } },
    {
      typeId: TYPE,
    },
  );
  return fs;
}

/** A real document hook, so the bar is exercised against real filesystem rules. */
async function documentFor(fs: FileSystem, path?: string) {
  const { result } = renderHook(() => useVfsDocument({ toolId: "chiptune", typeId: TYPE, fs }));
  if (path) {
    await act(async () => {
      await result.current.open(path);
    });
  }
  return result;
}

function bar(
  document: UseVfsDocumentResult,
  fs: FileSystem,
  overrides: Partial<React.ComponentProps<typeof DocumentFileBar>> = {},
) {
  return (
    <DocumentFileBar
      document={document}
      typeId={TYPE}
      onOpen={jest.fn()}
      onSave={jest.fn()}
      fs={fs}
      {...overrides}
    />
  );
}

describe("DocumentFileBar", () => {
  it("calls an unsaved document Untitled", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs);

    render(bar(document.current, fs));

    expect(screen.getByText("Untitled")).toBeInTheDocument();
  });

  it("names the open file", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs, "/Songs/intro.rsong.json");

    render(bar(document.current, fs));

    expect(screen.getByText("intro.rsong.json")).toBeInTheDocument();
  });

  it("marks unsaved changes visibly and by name", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs, "/Songs/intro.rsong.json");
    act(() => document.current.markDirty());

    render(bar(document.current, fs));

    expect(screen.getByLabelText("Unsaved changes")).toBeInTheDocument();
  });

  it("saves straight to the open file, with no dialog in the way", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs, "/Songs/intro.rsong.json");
    const onSave = jest.fn();
    render(bar(document.current, fs, { onSave }));

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(null);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("turns Save into Save As when there is nowhere to write yet", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs);
    const onSave = jest.fn();
    render(bar(document.current, fs, { onSave }));

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
  });

  it("turns Save into Save As once the file has been locked elsewhere", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs, "/Songs/intro.rsong.json");
    await act(async () => {
      await fs.setLocked("/Songs/intro.rsong.json", true);
    });
    const onSave = jest.fn();
    render(bar(document.current, fs, { onSave }));

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
  });

  it("reports where Save As should write", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs, "/Songs/intro.rsong.json");
    const onSave = jest.fn();
    render(bar(document.current, fs, { onSave }));

    await userEvent.click(screen.getByRole("button", { name: "Save As" }));
    await userEvent.clear(screen.getByLabelText("File name"));
    await userEvent.type(screen.getByLabelText("File name"), "copy");
    // The bar's own Save button shares the name, so ask the dialog for its one.
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ path: "/Songs/copy.rsong.json" }),
    );
  });

  it("offers the open file's name without its extension, so Save As is one word to retype", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs, "/Songs/intro.rsong.json");
    render(bar(document.current, fs));

    await userEvent.click(screen.getByRole("button", { name: "Save As" }));

    expect(screen.getByLabelText("File name")).toHaveValue("intro");
  });

  it("hands the chosen file to the tool rather than loading it itself", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs);
    const onOpen = jest.fn();
    render(bar(document.current, fs, { onOpen }));

    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.dblClick(screen.getByRole("option", { name: /intro\.rsong\.json/ }));

    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ name: "intro.rsong.json" }));
    expect(screen.queryByLabelText("Open File")).not.toBeInTheDocument();
  });

  it("offers only what this tool reads", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile(
      "/Songs/stray.chr",
      { encoding: "bytes", data: new Uint8Array(2) },
      { typeId: "character-rom" },
    );
    const document = await documentFor(fs);
    render(bar(document.current, fs));

    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.queryByRole("option", { name: /stray\.chr/ })).not.toBeInTheDocument();
  });

  it("widens what Open offers for a tool that reads more than it writes", async () => {
    const fs = await makeFileSystem();
    await fs.writeFile(
      "/Songs/stray.chr",
      { encoding: "bytes", data: new Uint8Array(2) },
      { typeId: "character-rom" },
    );
    const document = await documentFor(fs);
    render(bar(document.current, fs, { openTypeIds: [TYPE, "character-rom"] }));

    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.getByRole("option", { name: /stray\.chr/ })).toBeInTheDocument();
  });

  /*
   * Save As offered every type in the registry: a song could be saved as a
   * Machine ROM, and the store takes any type with any contents. The dialog
   * has a way to be told what a tool writes, and the bar never used it.
   */
  /** The types the open selector lists. Its list is the one its search field goes with; the dialog's files are a list too. */
  const typesOffered = () =>
    within(document.getElementById(screen.getByPlaceholderText("Search...").getAttribute("aria-controls")!) as HTMLElement)
      .getAllByRole("option")
      .map((option) => option.textContent);

  it("offers in Save As only the type this tool writes", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs);
    render(bar(document.current, fs));

    await userEvent.click(screen.getByRole("button", { name: "Save As" }));
    await userEvent.click(screen.getByLabelText("File type"));

    expect(typesOffered()).toContain("Song");
    expect(typesOffered()).not.toContain("Machine ROM");
    expect(typesOffered()).not.toContain("Character ROM");
  });

  it("offers more for a tool that writes more than one", async () => {
    const fs = await makeFileSystem();
    const document = await documentFor(fs);
    render(bar(document.current, fs, { saveTypeIds: [TYPE, "machine-rom"] }));

    await userEvent.click(screen.getByRole("button", { name: "Save As" }));
    await userEvent.click(screen.getByLabelText("File type"));

    expect(typesOffered()).toEqual(expect.arrayContaining(["Song", "Machine ROM"]));
    expect(typesOffered()).not.toContain("Character ROM");
  });
});
