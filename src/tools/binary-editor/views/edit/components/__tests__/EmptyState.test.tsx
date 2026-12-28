/**
 * The editor with nothing open.
 *
 * It said "No file loaded" over one button. A file could not be dropped on
 * it, and there was no way from it to a new document or back to the library.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { EmptyState } from "../EmptyState";

function open() {
  const onOpenFile = jest.fn();
  const onFile = jest.fn();
  render(<EmptyState onOpenFile={onOpenFile} onFile={onFile} />);
  return { onOpenFile, onFile };
}

it("opens a file that is dropped on it", () => {
  const { onFile } = open();
  const file = new File([new Uint8Array([1, 2, 3])], "boot.rom");

  fireEvent.drop(screen.getByRole("button", { name: /Drop a ROM file here/ }), { dataTransfer: { files: [file], types: ["Files"] } });

  expect(onFile).toHaveBeenCalledWith(file);
});

it("still opens the file browser from Open File", () => {
  const { onOpenFile } = open();

  fireEvent.click(screen.getByRole("button", { name: "Open File" }));

  expect(onOpenFile).toHaveBeenCalledTimes(1);
});

it("leads to a new document and back to the library", () => {
  open();

  expect(screen.getByRole("link", { name: "Create Empty" })).toHaveAttribute("href", "/tools/binary-rom-editor/add");
  expect(screen.getByRole("link", { name: "Back to Library" })).toHaveAttribute("href", "/tools/binary-rom-editor");
});
