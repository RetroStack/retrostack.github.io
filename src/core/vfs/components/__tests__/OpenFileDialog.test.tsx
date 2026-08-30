import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OpenFileDialog } from "../OpenFileDialog";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

async function makeFileSystem(): Promise<FileSystem> {
  const fs = new FileSystem(new MemoryBackend(), {
    journal: new VfsJournal(createMemoryStorage()),
  });
  await fs.initialize();
  await fs.ensureFolder("/Songs/Demos");
  await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: {} }, { typeId: "song" });
  await fs.writeFile(
    "/Songs/chargen.chr",
    { encoding: "bytes", data: new Uint8Array(8) },
    { typeId: "character-rom" },
  );
  return fs;
}

describe("OpenFileDialog", () => {
  it("cannot open until something is chosen", async () => {
    const fs = await makeFileSystem();
    render(<OpenFileDialog isOpen onClose={jest.fn()} onOpen={jest.fn()} fs={fs} />);

    expect(screen.getByRole("button", { name: "Open" })).toBeDisabled();
  });

  it("hands back the node, not its contents - reading may fail and this is not where to say so", async () => {
    const fs = await makeFileSystem();
    const onOpen = jest.fn();
    render(
      <OpenFileDialog isOpen onClose={jest.fn()} onOpen={onOpen} initialPath="/Songs" fs={fs} />,
    );

    await userEvent.click(screen.getByRole("option", { name: /intro\.rsong\.json/ }));
    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    expect(onOpen).toHaveBeenCalledWith(
      expect.objectContaining({ name: "intro.rsong.json", kind: "file" }),
    );
  });

  it("opens on a double click without a trip to the button", async () => {
    const fs = await makeFileSystem();
    const onOpen = jest.fn();
    render(
      <OpenFileDialog isOpen onClose={jest.fn()} onOpen={onOpen} initialPath="/Songs" fs={fs} />,
    );

    await userEvent.dblClick(screen.getByRole("option", { name: /chargen\.chr/ }));

    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ name: "chargen.chr" }));
  });

  it("enters a folder on a double click rather than trying to open it", async () => {
    const fs = await makeFileSystem();
    const onOpen = jest.fn();
    render(
      <OpenFileDialog isOpen onClose={jest.fn()} onOpen={onOpen} initialPath="/Songs" fs={fs} />,
    );

    await userEvent.dblClick(screen.getByRole("option", { name: /Demos/ }));

    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Demos", current: "page" })).toBeInTheDocument();
  });

  it("keeps Open disabled while a folder is what is selected", async () => {
    const fs = await makeFileSystem();
    render(
      <OpenFileDialog isOpen onClose={jest.fn()} onOpen={jest.fn()} initialPath="/Songs" fs={fs} />,
    );

    await userEvent.click(screen.getByRole("option", { name: /Demos/ }));

    expect(screen.getByRole("button", { name: "Open" })).toBeDisabled();
  });

  describe("narrowed to what the tool reads", () => {
    it("offers only files of those types", async () => {
      const fs = await makeFileSystem();
      render(
        <OpenFileDialog
          isOpen
          onClose={jest.fn()}
          onOpen={jest.fn()}
          initialPath="/Songs"
          typeIds={["song"]}
          fs={fs}
        />,
      );

      expect(screen.getByRole("option", { name: /intro\.rsong\.json/ })).toBeInTheDocument();
      expect(screen.queryByRole("option", { name: /chargen\.chr/ })).not.toBeInTheDocument();
    });

    it("says why a folder looks empty when it is only filtered", async () => {
      const fs = await makeFileSystem();
      render(
        <OpenFileDialog
          isOpen
          onClose={jest.fn()}
          onOpen={jest.fn()}
          initialPath="/Songs/Demos"
          typeIds={["song"]}
          fs={fs}
        />,
      );

      expect(screen.getByText("Nothing here this tool can open.")).toBeInTheDocument();
    });
  });

  it("reports how much room is left, so a save later is not a surprise", async () => {
    const fs = await makeFileSystem();
    render(<OpenFileDialog isOpen onClose={jest.fn()} onOpen={jest.fn()} fs={fs} />);

    expect(await screen.findByText(/across \d+ files/)).toBeInTheDocument();
  });

  it("closes without opening anything", async () => {
    const fs = await makeFileSystem();
    const onClose = jest.fn();
    const onOpen = jest.fn();
    render(<OpenFileDialog isOpen onClose={onClose} onOpen={onOpen} fs={fs} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });
});
