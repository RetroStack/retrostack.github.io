/**
 * The image importer's numbers: a number can be typed.
 *
 * Each field clamped and wrote the option on every keystroke. A character
 * width of 40 was 32 before the field was left; an emptied field was 8 at
 * once, so a width could not be cleared and typed again; and every key read
 * the sheet again. A field holds what is typed now and writes it once, when
 * it is left or Enter is pressed, and says so while it is out of range.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { getDefaultImageImportOptions } from "@/tools/character-editor/lib/import/imageImport";
import { IDLE_PICKER } from "@/tools/character-editor/lib/import/imagePicker";
import { ImageCellSettings } from "../ImageCellSettings";
import { ImageLayoutSettings } from "../ImageLayoutSettings";

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

const OPTIONS = { ...getDefaultImageImportOptions(), charWidth: 9, charHeight: 11, offsetX: 3, gapX: 6, pixelWidth: 2, forceColumns: 16 };

function layout() {
  const updateOption = jest.fn();
  const setGridLineOffsetX = jest.fn();
  render(
    <ImageLayoutSettings
      options={OPTIONS}
      updateOption={updateOption}
      gridLineOffsetX={13}
      gridLineOffsetY={14}
      setGridLineOffsetX={setGridLineOffsetX}
      setGridLineOffsetY={jest.fn()}
      picker={IDLE_PICKER}
      startPicker={jest.fn()}
      cancelPicker={jest.fn()}
      suggestedSizes={[]}
    />,
  );
  return { updateOption, setGridLineOffsetX };
}

function cells() {
  const updateOption = jest.fn();
  render(<ImageCellSettings options={OPTIONS} updateOption={updateOption} picker={IDLE_PICKER} startPicker={jest.fn()} cancelPicker={jest.fn()} />);
  return updateOption;
}

const inGroup = (group: string, label: string) => within(screen.getByRole("group", { name: group })).getByLabelText(label) as HTMLInputElement;

/** Type over a field one key at a time, as a keyboard does. */
function type(field: HTMLElement, text: string) {
  fireEvent.focus(field);
  for (let i = 0; i <= text.length; i++) fireEvent.change(field, { target: { value: text.slice(0, i) } });
}

describe("a character's width", () => {
  it("is written once, when the field is left, and not for each key", () => {
    const { updateOption } = layout();
    const field = screen.getByLabelText("Char Width");

    type(field, "12");
    expect(updateOption).not.toHaveBeenCalled();
    fireEvent.blur(field);

    expect(updateOption.mock.calls).toEqual([["charWidth", 12]]);
  });

  it("says a width past the most is out of range, and takes the most when the field is left", () => {
    const { updateOption } = layout();
    const field = screen.getByLabelText("Char Width");

    type(field, "40");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAttribute("title", "Out of range: 1 to 32");
    expect(updateOption).not.toHaveBeenCalled();

    fireEvent.blur(field);
    expect(updateOption.mock.calls).toEqual([["charWidth", 32]]);
  });

  it("keeps what it was when the field is emptied and left", () => {
    const { updateOption } = layout();
    const field = screen.getByLabelText("Char Width");

    type(field, "");
    fireEvent.blur(field);

    expect(updateOption).not.toHaveBeenCalled();
    expect(field).toHaveValue(9);
  });

  it("is written on Enter", () => {
    const { updateOption } = layout();
    const field = screen.getByLabelText("Char Height");

    type(field, "16");
    fireEvent.keyDown(field, { key: "Enter" });

    expect(updateOption.mock.calls).toEqual([["charHeight", 16]]);
  });
});

describe("what a field is for", () => {
  it("is still in its title, before its range", () => {
    layout();

    expect(screen.getByLabelText("Char Width")).toHaveAttribute("title", "Width of each character in logical pixels (not source pixels): 1 to 32");
  });

  it("stands alone where the field has no range", () => {
    layout();

    expect(inGroup("Grid Line Offset", "X")).toHaveAttribute("title", "Horizontal offset for alignment grid lines");
  });
});

describe("the other numbers", () => {
  it("take a negative start for the alignment lines, which have no range", () => {
    const { setGridLineOffsetX } = layout();
    const field = inGroup("Grid Line Offset", "X");

    type(field, "-4");
    fireEvent.blur(field);

    expect(setGridLineOffsetX.mock.calls).toEqual([[-4]]);
  });

  it("hold the offset of the first character at nothing or more", () => {
    const updateOption = cells();
    const field = inGroup("Offset", "X");

    type(field, "-5");
    expect(field).toHaveAttribute("aria-invalid", "true");
    fireEvent.blur(field);

    expect(updateOption.mock.calls).toEqual([["offsetX", 0]]);
  });

  it("hold a source pixel's size, the gap and the forced counts to their ranges", () => {
    const updateOption = cells();
    const commit = (field: HTMLElement, text: string) => {
      type(field, text);
      fireEvent.blur(field);
    };

    commit(inGroup("Pixel Size", "Width"), "250");
    commit(inGroup("Gap", "X"), "2000");
    commit(screen.getByLabelText("Columns"), "300");

    expect(updateOption.mock.calls).toEqual([["pixelWidth", 100], ["gapX", 1000], ["forceColumns", 256]]);
  });
});
