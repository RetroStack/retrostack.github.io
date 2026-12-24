import { render, screen, fireEvent } from "@testing-library/react";
import { FileDropZone } from "../FileDropZone";

function makeFileList(...files: File[]): FileList {
  return files as unknown as FileList;
}

const FILE = new File(["data"], "rom.bin");

describe("FileDropZone", () => {
  it("reflects the drag state in classes and content, and delivers dropped files", () => {
    const onFiles = jest.fn();
    render(
      <FileDropZone
        onFiles={onFiles}
        ariaLabel="Drop zone"
        className={(isDragging) => (isDragging ? "dragging" : "idle")}
      >
        {(isDragging) => <span>{isDragging ? "release" : "drop here"}</span>}
      </FileDropZone>,
    );

    const zone = screen.getByRole("button", { name: "Drop zone" });
    expect(zone).toHaveClass("idle");
    expect(screen.getByText("drop here")).toBeInTheDocument();

    fireEvent.dragOver(zone);
    expect(zone).toHaveClass("dragging");
    expect(screen.getByText("release")).toBeInTheDocument();

    fireEvent.dragLeave(zone);
    expect(zone).toHaveClass("idle");

    fireEvent.dragOver(zone);
    fireEvent.drop(zone, { dataTransfer: { files: makeFileList(FILE) } });
    expect(onFiles).toHaveBeenCalledTimes(1);
    expect(onFiles.mock.calls[0][0][0]).toBe(FILE);
    // Drop ends the drag state
    expect(zone).toHaveClass("idle");
  });

  it("ignores drops that carry no files", () => {
    const onFiles = jest.fn();
    render(
      <FileDropZone onFiles={onFiles} ariaLabel="Drop zone">
        <span>content</span>
      </FileDropZone>,
    );

    fireEvent.drop(screen.getByRole("button", { name: "Drop zone" }), { dataTransfer: { files: makeFileList() } });
    expect(onFiles).not.toHaveBeenCalled();
  });

  it("takes an inline style, fixed or as a function of the drag state", () => {
    const { rerender } = render(
      <FileDropZone onFiles={jest.fn()} ariaLabel="Drop zone" style={{ background: "red" }}>
        <span>content</span>
      </FileDropZone>,
    );
    const zone = screen.getByRole("button", { name: "Drop zone" });
    expect(zone).toHaveStyle({ background: "red" });

    rerender(
      <FileDropZone onFiles={jest.fn()} ariaLabel="Drop zone" style={(dragging) => (dragging ? undefined : { background: "blue" })}>
        <span>content</span>
      </FileDropZone>,
    );
    expect(zone).toHaveStyle({ background: "blue" });

    fireEvent.dragOver(zone);
    expect(zone.getAttribute("style") ?? "").not.toContain("background");
  });

  it("takes nothing while it is disabled: no click, no key, no drop, no highlight", () => {
    const onFiles = jest.fn();
    const { container } = render(
      <FileDropZone onFiles={onFiles} ariaLabel="Drop zone" disabled className={(dragging) => (dragging ? "lit" : "dark")}>
        <span>content</span>
      </FileDropZone>,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const opened = jest.spyOn(input, "click");
    const zone = screen.getByRole("button", { name: "Drop zone" });

    expect(zone).toHaveAttribute("aria-disabled", "true");
    expect(input).toBeDisabled();

    fireEvent.click(zone);
    fireEvent.keyDown(zone, { key: "Enter" });
    fireEvent.keyDown(zone, { key: " " });
    expect(opened).not.toHaveBeenCalled();

    // The browser is still kept from opening a file dropped here.
    expect(fireEvent.dragOver(zone)).toBe(false);
    expect(zone).toHaveClass("dark");
    expect(fireEvent.drop(zone, { dataTransfer: { files: makeFileList(FILE) } })).toBe(false);
    expect(onFiles).not.toHaveBeenCalled();
  });

  it("is not marked disabled otherwise", () => {
    render(
      <FileDropZone onFiles={jest.fn()} ariaLabel="Drop zone">
        <span>content</span>
      </FileDropZone>,
    );

    expect(screen.getByRole("button", { name: "Drop zone" })).not.toHaveAttribute("aria-disabled");
  });

  it("opens the file browser on click and on keyboard activation", () => {
    const { container } = render(
      <FileDropZone onFiles={jest.fn()} ariaLabel="Drop zone">
        <span>content</span>
      </FileDropZone>,
    );

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const clickSpy = jest.spyOn(input, "click");
    const zone = screen.getByRole("button", { name: "Drop zone" });

    fireEvent.click(zone);
    fireEvent.keyDown(zone, { key: "Enter" });
    fireEvent.keyDown(zone, { key: " " });
    fireEvent.keyDown(zone, { key: "a" });
    expect(clickSpy).toHaveBeenCalledTimes(3);
  });

  it("delivers files chosen through the input and resets it for reselection", () => {
    const onFiles = jest.fn();
    const { container } = render(
      <FileDropZone onFiles={onFiles} ariaLabel="Drop zone">
        <span>content</span>
      </FileDropZone>,
    );

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: makeFileList(FILE) } });

    expect(onFiles).toHaveBeenCalledTimes(1);
    expect(input.value).toBe("");
  });
});
