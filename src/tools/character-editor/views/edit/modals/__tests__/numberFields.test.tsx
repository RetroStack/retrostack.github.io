/**
 * The numbers in the editor's dialogs: a number can be typed.
 *
 * Resize and Paste Hex clamped each key as it came, so an emptied field was 1
 * at once and a 40 was 32 before anyone had finished typing. Scale's own
 * factor refused what was not yet a factor: the 0 of 0.5 was not taken, and
 * the field went back to what it held.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { HexPasteModal } from "../HexPasteModal";
import { ResizeModal } from "../ResizeModal";
import { ScaleModal } from "../ScaleModal";

// jsdom lays nothing out, so the trap finds nothing to focus and takes the focus to the dialog's box: a blur no browser gives the field.
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const CONFIG: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };

describe("Resize", () => {
  function open() {
    const onResize = jest.fn();
    render(<ResizeModal isOpen onClose={jest.fn()} currentWidth={8} currentHeight={12} onResize={onResize} />);
    return { onResize, width: screen.getByLabelText("Width") as HTMLInputElement };
  }

  it("lets a width be cleared and typed again", () => {
    const { width } = open();

    fireEvent.change(width, { target: { value: "" } });
    expect(width.value).toBe("");
    fireEvent.change(width, { target: { value: "2" } });
    fireEvent.change(width, { target: { value: "24" } });
    fireEvent.blur(width);

    expect(width.value).toBe("24");
  });

  it("says a width past the most is out of range, and takes the most when the field is left", () => {
    const { width } = open();

    fireEvent.change(width, { target: { value: "40" } });
    expect(width.value).toBe("40");
    expect(width).toHaveAttribute("aria-invalid", "true");

    fireEvent.blur(width);
    expect(width.value).toBe("32");
  });

  it("applies what was typed when Apply is clicked straight from the field", async () => {
    const user = userEvent.setup();
    const { onResize, width } = open();

    await user.clear(width);
    await user.type(width, "16");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(onResize).toHaveBeenCalledWith(16, 12, expect.anything());
  });

  it("applies what was typed on Enter in the field", async () => {
    const user = userEvent.setup();
    const { onResize, width } = open();

    await user.clear(width);
    await user.type(width, "16{Enter}");

    expect(onResize).toHaveBeenCalledTimes(1);
    expect(onResize).toHaveBeenCalledWith(16, 12, expect.anything());
  });
});

describe("Paste Hex", () => {
  it("lets a character's width be cleared and typed again", () => {
    render(<HexPasteModal isOpen onClose={jest.fn()} currentConfig={CONFIG} onImport={jest.fn()} />);
    const width = screen.getByRole("spinbutton", { name: "Width" }) as HTMLInputElement;

    fireEvent.change(width, { target: { value: "" } });
    expect(width.value).toBe("");
    fireEvent.change(width, { target: { value: "12" } });
    fireEvent.blur(width);

    expect(width.value).toBe("12");
  });
});

describe("Scale", () => {
  const BLOCK: Character = { pixels: Array.from({ length: 8 }, () => new Array(8).fill(true)) };

  function open() {
    const onScale = jest.fn();
    render(<ScaleModal isOpen onClose={jest.fn()} onScale={onScale} characters={[BLOCK]} selectedIndices={new Set([0])} config={CONFIG} />);
    return { onScale, factor: screen.getByRole("spinbutton", { name: "Custom scale factor" }) as HTMLInputElement };
  }

  it("lets a factor below one be typed, whose first key is a nought", () => {
    const { factor } = open();

    fireEvent.change(factor, { target: { value: "0" } });
    expect(factor.value).toBe("0");
    fireEvent.change(factor, { target: { value: "0.5" } });
    fireEvent.blur(factor);

    expect(factor.value).toBe("0.5");
  });

  it("scales by the factor typed when Enter is pressed in its field", () => {
    const { onScale, factor } = open();

    fireEvent.focus(factor);
    fireEvent.change(factor, { target: { value: "0.5" } });
    fireEvent.keyDown(factor, { key: "Enter" });

    expect(onScale).toHaveBeenCalledWith(0.5, expect.anything(), expect.anything());
  });

  it("holds a factor to two places and to its range", () => {
    const { factor } = open();

    fireEvent.change(factor, { target: { value: "1.23456" } });
    fireEvent.blur(factor);
    expect(factor.value).toBe("1.23");

    fireEvent.change(factor, { target: { value: "25" } });
    expect(factor).toHaveAttribute("aria-invalid", "true");
    fireEvent.blur(factor);
    expect(factor.value).toBe("10");
  });
});
