/**
 * The editor's chrome, as it reads and as a keyboard and a screen reader
 * meet it.
 *
 * The header named a character by ASCII as though every set were in ASCII
 * order: index 0 of an Apple I ROM was "NUL (Null)". A collapsed group of
 * the transform toolbar kept its buttons in the tab order, unseen. The
 * erase toggle changed its name with its state and said it was pressed too.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { CharacterInfoSlot } from "../CharacterInfoSlot";
import { DrawingToolbar } from "../DrawingToolbar";
import { TransformToolbar } from "../TransformToolbar";

describe("the header's character", () => {
  it("is named by where it is in the set, in decimal and in hex", () => {
    render(<CharacterInfoSlot characterIndex={0} totalCharacters={64} />);

    expect(screen.getByText("#0 · 0x00 of 64")).toBeInTheDocument();
  });

  it("says what its place is in ASCII as a reading of it, not as what the character is", () => {
    const { rerender } = render(<CharacterInfoSlot characterIndex={0} totalCharacters={64} />);
    expect(screen.getByText("ASCII NUL")).toHaveAttribute("title", "In ASCII this place is NUL (Null). The set may put another character here.");

    rerender(<CharacterInfoSlot characterIndex={65} totalCharacters={128} />);
    expect(screen.getByText("#65 · 0x41 of 128")).toBeInTheDocument();
    expect(screen.getByText("ASCII 'A'")).toHaveAttribute("title", "In ASCII this place is 'A'. The set may put another character here.");
  });

  it("says nothing of ASCII past where ASCII ends", () => {
    render(<CharacterInfoSlot characterIndex={200} totalCharacters={256} />);

    expect(screen.getByText("#200 · 0xC8 of 256")).toBeInTheDocument();
    expect(screen.queryByText(/ASCII/)).toBeNull();
  });
});

/*
 * On a phone the header had the set's name and nothing of the character, and
 * the only way to the next one was the grid in a sheet.
 */
describe("the header's character, with the ways to its neighbors", () => {
  it("has a button to the character before and the one after, where it is given the ways", () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    render(<CharacterInfoSlot characterIndex={5} totalCharacters={64} onPrevious={onPrevious} onNext={onNext} />);

    fireEvent.click(screen.getByRole("button", { name: "Previous Character" }));
    fireEvent.click(screen.getByRole("button", { name: "Next Character" }));

    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(screen.getByText("#5 · 0x05 of 64")).toBeInTheDocument();
  });

  it("stops at the set's first and last character", () => {
    const { rerender } = render(<CharacterInfoSlot characterIndex={0} totalCharacters={64} onPrevious={jest.fn()} onNext={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Previous Character" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next Character" })).toBeEnabled();

    rerender(<CharacterInfoSlot characterIndex={63} totalCharacters={64} onPrevious={jest.fn()} onNext={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Previous Character" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next Character" })).toBeDisabled();
  });

  it("has neither where it is given no ways, as in the wide header", () => {
    render(<CharacterInfoSlot characterIndex={5} totalCharacters={64} />);

    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("a group of the transform toolbar", () => {
  const handlers = () =>
    Object.fromEntries(
      ["onShift", "onRotate", "onFlipHorizontal", "onFlipVertical", "onInvert", "onClear", "onFill", "onCenter", "onScale", "onDelete", "onCopy", "onAdd", "onDuplicate", "onImport"].map((name) => [name, jest.fn()]),
    ) as unknown as React.ComponentProps<typeof TransformToolbar>;

  it("is open to begin with, all four of them", () => {
    render(<TransformToolbar {...handlers()} />);

    for (const group of ["Shift", "Modify", "Char"]) expect(screen.getByRole("button", { name: group })).toHaveAttribute("aria-expanded", "true");
  });

  it("takes its buttons out of reach when it is closed, and gives them back when it is opened", () => {
    render(<TransformToolbar {...handlers()} />);
    const toggle = screen.getByRole("button", { name: "Shift" });
    const group = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(group).not.toHaveAttribute("inert");
    expect(within(group).getAllByRole("button").length).toBeGreaterThan(0);

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(group).toHaveAttribute("inert");

    fireEvent.click(toggle);
    expect(group).not.toHaveAttribute("inert");
  });
});

describe("the erase toggle", () => {
  function mount(drawValue: boolean) {
    render(<DrawingToolbar selectedTool="line" onToolSelect={jest.fn()} brushSize={1} onBrushSizeChange={jest.fn()} fillMode="outline" onFillModeChange={jest.fn()} drawValue={drawValue} onToggleDrawMode={jest.fn()} />);
  }

  it("keeps one name, and says by its state whether it is on", () => {
    mount(true);
    expect(screen.getByRole("button", { name: "Erase" })).toHaveAttribute("aria-pressed", "false");
  });

  it("is pressed while erasing, under the same name", () => {
    mount(false);
    expect(screen.getByRole("button", { name: "Erase" })).toHaveAttribute("aria-pressed", "true");
  });
});
