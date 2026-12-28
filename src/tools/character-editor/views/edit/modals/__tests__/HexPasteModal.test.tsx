/**
 * Paste Hex reads bytes at a size of its own choosing, and the set has its
 * size too. Characters of another size went into the set as they came: the
 * editor showed them whole, and Save wrote only the set's width and height
 * of each.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { HexPasteModal } from "../HexPasteModal";

const CONFIG: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };
const SIXTEEN_ROWS = [...new Array(8).fill("0xFF"), ...new Array(8).fill("0x00")].join(", ");

function open() {
  const imported: Character[][] = [];
  render(<HexPasteModal isOpen onClose={() => {}} currentConfig={CONFIG} onImport={(characters) => imported.push(characters)} />);
  const [width, height] = screen.getAllByRole("spinbutton") as HTMLInputElement[];
  return { imported, width: width!, height: height! };
}

describe("pasting hex at a size that is not the set's", () => {
  it("says the characters will be fitted to the set, and how", () => {
    const { height } = open();
    expect(screen.queryByText(/fitted to the set/)).not.toBeInTheDocument();

    fireEvent.change(height, { target: { value: "16" } });
    fireEvent.blur(height);

    expect(screen.getByText("These are read as 8×16 and the set is 8×8: each is fitted to the set from its top left, cropped or padded.")).toBeInTheDocument();
  });

  it("says nothing while the size is the set's", () => {
    const { height } = open();

    fireEvent.change(height, { target: { value: "16" } });
    fireEvent.blur(height);
    fireEvent.change(height, { target: { value: "8" } });
    fireEvent.blur(height);

    expect(screen.queryByText(/fitted to the set/)).not.toBeInTheDocument();
  });

  it("hands over what was read, at the size it was read at: the fitting is the editor's", () => {
    const { imported, height } = open();
    fireEvent.change(height, { target: { value: "16" } });
    fireEvent.blur(height);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: SIXTEEN_ROWS } });

    fireEvent.click(screen.getByRole("button", { name: /^Import/ }));

    expect(imported).toHaveLength(1);
    expect(imported[0]![0]!.pixels).toHaveLength(16);
  });
});

describe("Paste from clipboard", () => {
  function clipboard(readText: (() => Promise<string>) | undefined) {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: readText ? { readText } : undefined });
  }
  afterEach(() => clipboard(undefined));

  it("puts the clipboard's text in the box", async () => {
    clipboard(async () => "0xFF, 0x00");
    open();

    fireEvent.click(screen.getByRole("button", { name: "Paste from clipboard" }));

    expect(await screen.findByDisplayValue("0xFF, 0x00")).toBeInTheDocument();
  });

  it("says so when the browser refuses, and how to paste instead", async () => {
    // Nothing happened and nothing was said: the button looked broken.
    clipboard(async () => Promise.reject(new DOMException("denied", "NotAllowedError")));
    open();

    fireEvent.click(screen.getByRole("button", { name: "Paste from clipboard" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The browser refused access to the clipboard. Click in the box and press Ctrl+V (Cmd+V on a Mac) instead.",
    );
  });

  it("takes the message away once there is something in the box", async () => {
    clipboard(async () => Promise.reject(new DOMException("denied", "NotAllowedError")));
    open();
    fireEvent.click(screen.getByRole("button", { name: "Paste from clipboard" }));
    await screen.findByRole("alert");

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "0xFF" } });

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
