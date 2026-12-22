/**
 * Text Preview's All Characters, which is what the preview opens on.
 *
 * It was made as text and read back as text, where code 10 is a line break:
 * the first line held ten characters and the next six, and character 10 was
 * not drawn at all.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacters } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { TextPreviewModal } from "../TextPreviewModal";

const CONFIG: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };
const COLORS = { foreground: "#ffffff", background: "#000000", gridColor: "#333333" };

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

function open(count: number) {
  render(<TextPreviewModal isOpen onClose={() => {}} characters={createMockCharacters(count, 8, 8)} config={CONFIG} colors={COLORS} />);
}

/** How many characters each line of the preview draws. */
const drawnLines = () => [...screen.getByTestId("text-preview-lines").children].map((line) => line.querySelectorAll("canvas").length);

describe("Text Preview", () => {
  it("opens on every character of the set, sixteen to a line", () => {
    open(40);

    expect(drawnLines()).toEqual([16, 16, 8]);
  });

  it("sets typed text in the font, a line to a line, and All Characters brings the set back", () => {
    open(40);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "AB\nC" } });
    expect(drawnLines()).toEqual([2, 1]);

    fireEvent.click(screen.getByRole("button", { name: "All Characters" }));
    expect(drawnLines()).toEqual([16, 16, 8]);
  });

  it("shows no control characters in the text box while it shows the whole set", () => {
    open(40);

    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});
