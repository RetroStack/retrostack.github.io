/**
 * The tape and the disk converter's drop zones.
 *
 * Each was a div that answered a click and a drop and nothing else: no role,
 * no place in the tab order, no key. Someone without a mouse could not give
 * either converter a file. The disk zone also left its picker holding the
 * file chosen, and a picker that still holds a file says nothing when the
 * same file is chosen again.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import DiskDropZone from "@/tools/ide/views/disk-converter/components/DropZone";
import TapeDropZone from "@/tools/ide/views/tape-converter/components/DropZone";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";

const fileOf = (name: string, bytes: number[] = [1, 2, 3]) => new File([new Uint8Array(bytes)], name);

/** The zone's picker, and how often it has been opened. */
function picker(container: HTMLElement) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  return { input, opened: jest.spyOn(input, "click").mockImplementation(() => {}) };
}

describe("the tape converter's drop zone", () => {
  const loadFile = jest.fn();
  const reset = jest.fn();

  beforeEach(() => {
    loadFile.mockReset();
    reset.mockReset();
    useTapeConverterStore.setState({ loadFile, reset, inputFileName: null });
  });

  it("is a button in the tab order, named for what it takes", () => {
    render(<TapeDropZone />);

    const zone = screen.getByRole("button", { name: /Drop a tape file here, or click to browse/ });
    expect(zone).toHaveAttribute("tabindex", "0");
    // The formats it reads are part of what a screen reader is told.
    expect(zone).toHaveAccessibleName(expect.stringContaining(".cas"));
  });

  it("opens the picker on Enter and on Space, as on a click", () => {
    const { container } = render(<TapeDropZone />);
    const { opened } = picker(container);
    const zone = screen.getByRole("button", { name: /Drop a tape file here/ });

    fireEvent.keyDown(zone, { key: "Enter" });
    fireEvent.keyDown(zone, { key: " " });
    expect(opened).toHaveBeenCalledTimes(2);

    fireEvent.click(zone);
    expect(opened).toHaveBeenCalledTimes(3);

    fireEvent.keyDown(zone, { key: "a" });
    expect(opened).toHaveBeenCalledTimes(3);
  });

  it("clears what was loaded and loads the file dropped on it", () => {
    render(<TapeDropZone />);
    const file = fileOf("game.cas");

    fireEvent.drop(screen.getByText(/Drop a tape file here/).parentElement!, { dataTransfer: { files: [file] } });

    expect(reset).toHaveBeenCalledTimes(1);
    expect(loadFile).toHaveBeenCalledWith(file);
    expect(reset.mock.invocationCallOrder[0]).toBeLessThan(loadFile.mock.invocationCallOrder[0]!);
  });

  it("loads the file chosen, and lets the same file be chosen again", () => {
    const { container } = render(<TapeDropZone />);
    const { input } = picker(container);
    const file = fileOf("game.cas");

    fireEvent.change(input, { target: { files: [file] } });

    expect(loadFile).toHaveBeenCalledWith(file);
    expect(input.value).toBe("");
  });

  it("says a file can be replaced once one is loaded", () => {
    useTapeConverterStore.setState({ inputFileName: "game.cas" });
    render(<TapeDropZone />);

    expect(screen.getByRole("button", { name: /Drop another file to replace, or click to browse/ })).toBeInTheDocument();
  });
});

describe("the disk converter's drop zone", () => {
  it("is a button in the tab order, named for what it takes", () => {
    render(<DiskDropZone onFile={jest.fn()} />);

    const zone = screen.getByRole("button", { name: /Drop a disk image here or click to browse/ });
    expect(zone).toHaveAttribute("tabindex", "0");
    expect(zone).toHaveAccessibleName(expect.stringContaining(".jv1, .jv3, .dmk, .dsk"));
  });

  it("offers in its picker the extensions it says it takes", () => {
    const { container } = render(<DiskDropZone onFile={jest.fn()} />);

    expect(container.querySelector('input[type="file"]')).toHaveAttribute("accept", ".jv1,.jv3,.dmk,.dsk");
  });

  it("opens the picker on Enter and on Space", () => {
    const { container } = render(<DiskDropZone onFile={jest.fn()} />);
    const { opened } = picker(container);
    const zone = screen.getByRole("button", { name: /Drop a disk image here/ });

    fireEvent.keyDown(zone, { key: "Enter" });
    fireEvent.keyDown(zone, { key: " " });

    expect(opened).toHaveBeenCalledTimes(2);
  });

  it("hands over the name and the bytes of the file chosen", async () => {
    const onFile = jest.fn();
    const { container } = render(<DiskDropZone onFile={onFile} />);

    fireEvent.change(picker(container).input, { target: { files: [fileOf("dos.jv1", [7, 8])] } });

    await waitFor(() => expect(onFile).toHaveBeenCalledWith("dos.jv1", new Uint8Array([7, 8])));
  });

  it("empties its picker after a choice, so that choosing the same disk again is heard", () => {
    // A browser fires no change event for a picker that already holds the file. What can be
    // held here is the cause: the picker is emptied once its file has been taken.
    const { container } = render(<DiskDropZone onFile={jest.fn()} />);
    const { input } = picker(container);
    const emptied = jest.fn();
    Object.defineProperty(input, "value", { configurable: true, get: () => "C:\\fakepath\\dos.jv1", set: emptied });

    fireEvent.change(input, { target: { files: [fileOf("dos.jv1")] } });

    expect(emptied).toHaveBeenCalledWith("");
  });

  it("hands over a file dropped on it", async () => {
    const onFile = jest.fn();
    render(<DiskDropZone onFile={onFile} />);

    fireEvent.drop(screen.getByText(/Drop a disk image here/).parentElement!, { dataTransfer: { files: [fileOf("games.dsk", [5])] } });

    await waitFor(() => expect(onFile).toHaveBeenCalledWith("games.dsk", new Uint8Array([5])));
  });

  it("says why a file could not be read, in the zone and in its name", async () => {
    const unreadable = fileOf("gone.jv1");
    Object.defineProperty(unreadable, "arrayBuffer", { value: () => Promise.reject(new Error("The file is gone")) });
    const onFile = jest.fn();
    const { container } = render(<DiskDropZone onFile={onFile} />);

    fireEvent.change(picker(container).input, { target: { files: [unreadable] } });

    expect(await screen.findByText('Could not read "gone.jv1": The file is gone')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Could not read "gone.jv1"/ })).toBeInTheDocument();
    expect(onFile).not.toHaveBeenCalled();
  });
});
