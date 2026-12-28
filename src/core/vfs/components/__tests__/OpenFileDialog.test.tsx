import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OpenFileDialog } from "../OpenFileDialog";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";

async function makeFileSystem(): Promise<FileSystem> {
  const fs = await createMemoryFileSystem();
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

/*
 * The dialog was mounted while closed and read where to start once, on its
 * first render. So it started where the page stood before it knew its folder
 * (the root, on a cold load), opened the next time wherever it had been left,
 * and still held the file picked the time before, with Open enabled for it.
 */
describe("OpenFileDialog, opened more than once", () => {
  function Host({ fs, initialPath, isOpen }: { fs: FileSystem; initialPath: string; isOpen: boolean }) {
    return <OpenFileDialog isOpen={isOpen} onClose={jest.fn()} onOpen={jest.fn()} initialPath={initialPath} fs={fs} />;
  }

  it("starts in the folder it is given when it opens, not the one it was first drawn with", async () => {
    const fs = await makeFileSystem();
    // Drawn closed while the page did not know its folder yet.
    const view = render(<Host fs={fs} initialPath="/" isOpen={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    view.rerender(<Host fs={fs} initialPath="/Songs" isOpen />);

    expect(await screen.findByRole("option", { name: /intro\.rsong\.json/ })).toBeInTheDocument();
  });

  it("opens afresh each time: the folder it is given, and nothing chosen", async () => {
    const fs = await makeFileSystem();
    const view = render(<Host fs={fs} initialPath="/Songs" isOpen />);
    await userEvent.dblClick(await screen.findByRole("option", { name: /Demos/ }));
    expect(screen.queryByRole("option", { name: /intro\.rsong\.json/ })).toBeNull();

    view.rerender(<Host fs={fs} initialPath="/Songs" isOpen={false} />);
    view.rerender(<Host fs={fs} initialPath="/Songs" isOpen />);
    expect(await screen.findByRole("option", { name: /intro\.rsong\.json/ })).toBeInTheDocument();

    // A file picked and then the dialog closed: it is not still picked the next time.
    await userEvent.click(screen.getByRole("option", { name: /intro\.rsong\.json/ }));
    expect(screen.getByRole("button", { name: "Open" })).toBeEnabled();
    view.rerender(<Host fs={fs} initialPath="/Songs" isOpen={false} />);
    view.rerender(<Host fs={fs} initialPath="/Songs" isOpen />);
    await screen.findByRole("option", { name: /intro\.rsong\.json/ });
    expect(screen.getByRole("button", { name: "Open" })).toBeDisabled();
  });
});
