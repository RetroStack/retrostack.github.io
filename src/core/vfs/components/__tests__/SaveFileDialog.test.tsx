import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SaveFileDialog } from "../SaveFileDialog";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

async function openOn(backend: MemoryBackend): Promise<FileSystem> {
  const fs = new FileSystem(backend, { journal: new VfsJournal(createMemoryStorage()) });
  await fs.initialize();
  return fs;
}

async function makeFileSystem(backend: MemoryBackend = new MemoryBackend()): Promise<FileSystem> {
  const fs = await openOn(backend);
  await fs.ensureFolder("/Songs/Demos");
  await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: {} }, { typeId: "song" });
  return fs;
}

/**
 * Turn an existing file into bundled content, the way the seeder will.
 *
 * There is no supported call for it yet - `writeFile` always produces a user
 * file - so the record is written through the backend and the filesystem
 * reopened over it.
 */
async function makeBuiltIn(fs: FileSystem, backend: MemoryBackend, path: string): Promise<void> {
  const id = fs.stat(path)!.id;
  await fs.flush();
  const records = await backend.load();
  const record = records.find((entry) => entry.id === id)!;
  await backend.commit({
    puts: [{ record: { ...record, readOnly: true, origin: "builtin", builtinKey: "stock" } }],
    deletes: [],
  });
}

function dialog(
  fs: FileSystem,
  overrides: Partial<React.ComponentProps<typeof SaveFileDialog>> = {},
) {
  return (
    <SaveFileDialog
      isOpen
      onClose={jest.fn()}
      onSave={jest.fn()}
      typeId="song"
      initialPath="/Songs"
      fs={fs}
      {...overrides}
    />
  );
}

describe("SaveFileDialog", () => {
  it("will not save without a name", async () => {
    const fs = await makeFileSystem();
    render(dialog(fs));

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByText("Give the file a name.")).toBeInTheDocument();
  });

  it("shows exactly where the file will land, extension included", async () => {
    const fs = await makeFileSystem();
    render(dialog(fs));

    await userEvent.type(screen.getByLabelText("File name"), "ballad");

    expect(screen.getByText("Saves to /Songs/ballad.rsong.json")).toBeInTheDocument();
  });

  it("reports the whole target, so the caller writes exactly what was shown", async () => {
    const fs = await makeFileSystem();
    const onSave = jest.fn();
    render(dialog(fs, { onSave }));

    await userEvent.type(screen.getByLabelText("File name"), "ballad");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith({
      path: "/Songs/ballad.rsong.json",
      folder: "/Songs",
      name: "ballad.rsong.json",
      typeId: "song",
      overwrites: false,
    });
  });

  it("does not double the extension when the user typed it", async () => {
    const fs = await makeFileSystem();
    const onSave = jest.fn();
    render(dialog(fs, { onSave }));

    await userEvent.type(screen.getByLabelText("File name"), "ballad.rsong.json");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: "ballad.rsong.json" }));
  });

  it("saves into the folder the user navigated to", async () => {
    const fs = await makeFileSystem();
    const onSave = jest.fn();
    render(dialog(fs, { onSave }));

    await userEvent.dblClick(screen.getByRole("option", { name: /Demos/ }));
    await userEvent.type(screen.getByLabelText("File name"), "ballad");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ folder: "/Songs/Demos", path: "/Songs/Demos/ballad.rsong.json" }),
    );
  });

  it("follows the type the user picked, not the one they were given", async () => {
    const fs = await makeFileSystem();
    const onSave = jest.fn();
    render(dialog(fs, { onSave }));

    await userEvent.type(screen.getByLabelText("File name"), "boot");
    await userEvent.click(screen.getByLabelText("File type"));
    await userEvent.click(screen.getByRole("option", { name: "Machine ROM" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ typeId: "machine-rom", name: "boot.rom" }),
    );
  });

  describe("when something is already there", () => {
    it("warns and offers to replace rather than refusing", async () => {
      const fs = await makeFileSystem();
      const onSave = jest.fn();
      render(dialog(fs, { onSave }));

      await userEvent.type(screen.getByLabelText("File name"), "intro");

      expect(screen.getByText(/already here and will be replaced/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Replace" }));
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ overwrites: true }));
    });

    // A tool whose Save As always makes a new file - a character set never replaces another - has no Replace to offer.
    it("refuses the name, and offers no Replace, for a tool that never replaces", async () => {
      const fs = await makeFileSystem();
      const onSave = jest.fn();
      render(dialog(fs, { onSave, allowReplace: false }));

      await userEvent.type(screen.getByLabelText("File name"), "intro");

      expect(screen.getByText("A file of that name is already here. Choose another name.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Replace" })).toBeNull();
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      await userEvent.type(screen.getByLabelText("File name"), "{Enter}");
      expect(onSave).not.toHaveBeenCalled();

      // Another name in the same folder is free.
      await userEvent.type(screen.getByLabelText("File name"), " 2");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ path: "/Songs/intro 2.rsong.json", overwrites: false }));
    });

    it("fills the name in from a file the user clicked, which is how you overwrite one", async () => {
      const fs = await makeFileSystem();
      render(dialog(fs));

      await userEvent.click(screen.getByRole("option", { name: /intro\.rsong\.json/ }));

      expect(screen.getByLabelText("File name")).toHaveValue("intro.rsong.json");
    });

    it("refuses a built-in, which no save can replace", async () => {
      const backend = new MemoryBackend();
      const fs = await makeFileSystem(backend);
      await makeBuiltIn(fs, backend, "/Songs/intro.rsong.json");
      const reopened = await openOn(backend);
      render(dialog(reopened));

      await userEvent.type(screen.getByLabelText("File name"), "intro");

      expect(screen.getByText(/built in and cannot be replaced/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Replace" })).toBeDisabled();
    });

    it("refuses a locked file and says how to proceed", async () => {
      const fs = await makeFileSystem();
      await fs.setLocked("/Songs/intro.rsong.json", true);
      render(dialog(fs));

      await userEvent.type(screen.getByLabelText("File name"), "intro");

      expect(screen.getByText(/locked\. Unlock it first/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Replace" })).toBeDisabled();
    });

    it("refuses to write over a folder", async () => {
      const fs = await makeFileSystem();
      render(dialog(fs, { typeId: "" }));

      await userEvent.type(screen.getByLabelText("File name"), "Demos");

      expect(screen.getByText("A folder of that name is already here.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Replace" })).toBeDisabled();
    });
  });

  it("says of a name that is too long that it is too long", async () => {
    const fs = await makeFileSystem();
    render(dialog(fs));

    fireEvent.change(screen.getByLabelText("File name"), { target: { value: "x".repeat(300) } });

    expect(screen.getByText(/^A name can be 255 characters at most; this one is 3\d\d\.$/)).toBeInTheDocument();
    expect(screen.queryByText(/cannot contain slashes/)).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("refuses a name a filesystem cannot hold", async () => {
    const fs = await makeFileSystem();
    render(dialog(fs));

    await userEvent.type(screen.getByLabelText("File name"), "a/b");

    expect(screen.getByText(/cannot contain slashes/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("forgets the last document's name when reopened for another", async () => {
    const fs = await makeFileSystem();
    const { rerender } = render(dialog(fs, { initialName: "first" }));
    expect(screen.getByLabelText("File name")).toHaveValue("first");

    rerender(dialog(fs, { isOpen: false, initialName: "second" }));
    rerender(dialog(fs, { isOpen: true, initialName: "second" }));

    expect(screen.getByLabelText("File name")).toHaveValue("second");
  });

  it("reports how much room is left before the write, not after it fails", async () => {
    const fs = await makeFileSystem();
    render(dialog(fs));

    expect(await screen.findByText(/across \d+ files? in \d+ folders?/)).toBeInTheDocument();
  });
});
