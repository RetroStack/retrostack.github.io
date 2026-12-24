/**
 * What the binary ROM importer takes for a ROM file.
 *
 * A ROM dump has no extension of its own. They are named after the socket
 * they came out of (901225-01.u5), after the tool that made them (.64c), or
 * not at all. The importer said it took any of them, in a comment, and took
 * five extensions.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ImportDropZone } from "../ImportDropZone";

function choose(file: File) {
  const onFileSelect = jest.fn();
  const { container } = render(<ImportDropZone onFileSelect={onFileSelect} selectedFile={null} />);
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
  return onFileSelect;
}

describe("the binary ROM importer's file", () => {
  it.each(["901225-01.u5", "chargen.64c", "font.prg", "CHARGEN", "dump.bin"])("may be called %s", async (name) => {
    const onFileSelect = choose(new File([new Uint8Array(16)], name));

    await waitFor(() => expect(onFileSelect).toHaveBeenCalledTimes(1));
    expect(onFileSelect.mock.calls[0]![0].name).toBe(name);
    expect(screen.queryByText(/Invalid file type/)).not.toBeInTheDocument();
  });

  it("may not be larger than a megabyte, whatever it is called", async () => {
    const large = Object.defineProperty(new File([""], "901225-01.u5"), "size", { value: 1024 * 1024 + 1 });

    const onFileSelect = choose(large);

    expect(await screen.findByText("File too large. Maximum size is 1 MB.")).toBeInTheDocument();
    expect(onFileSelect).not.toHaveBeenCalled();
  });
});
