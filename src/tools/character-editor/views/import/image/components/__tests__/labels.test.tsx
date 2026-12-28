/**
 * The image importer's settings, by their labels.
 *
 * Every field had a label beside it and none was tied to its field: a screen
 * reader came to a number with no name, and three pairs of fields called X
 * and Y could not be told apart. Each label is its field's now, and a pair
 * of fields is a group named by the heading over it.
 */
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { getDefaultImageImportOptions } from "@/tools/character-editor/lib/import/imageImport";
import { IDLE_PICKER } from "@/tools/character-editor/lib/import/imagePicker";
import { ImageCellSettings } from "../ImageCellSettings";
import { ImageLayoutSettings } from "../ImageLayoutSettings";

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

const OPTIONS = { ...getDefaultImageImportOptions(), offsetX: 3, offsetY: 4, pixelWidth: 2, pixelHeight: 5, gapX: 6, gapY: 7, forceColumns: 16, forceRows: 8, threshold: 99, charWidth: 9, charHeight: 11, rotation: 2 };

/** The field with this label inside the group with this name, and what it holds. */
const inGroup = (group: string, label: string) => (within(screen.getByRole("group", { name: group })).getByLabelText(label) as HTMLInputElement).value;
const field = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe("where the cells are and how their pixels are read", () => {
  function mount() {
    const updateOption = jest.fn();
    render(<ImageCellSettings options={OPTIONS} updateOption={updateOption} picker={IDLE_PICKER} startPicker={jest.fn()} cancelPicker={jest.fn()} />);
    return updateOption;
  }

  it("names each pair of fields by its heading, so that one X is told from another", () => {
    mount();

    expect([inGroup("Offset", "X"), inGroup("Offset", "Y")]).toEqual(["3", "4"]);
    expect([inGroup("Pixel Size", "Width"), inGroup("Pixel Size", "Height")]).toEqual(["2", "5"]);
    expect([inGroup("Gap", "X"), inGroup("Gap", "Y")]).toEqual(["6", "7"]);
  });

  it("ties Columns, Rows and Threshold to their fields", () => {
    mount();

    expect([field("Columns"), field("Rows"), field("Threshold")]).toEqual(["16", "8", "99"]);
  });

  it("changes the option a field is labelled for", () => {
    const updateOption = mount();

    const gapY = within(screen.getByRole("group", { name: "Gap" })).getByLabelText("Y");
    fireEvent.change(gapY, { target: { value: "12" } });
    fireEvent.blur(gapY);

    expect(updateOption).toHaveBeenCalledWith("gapY", 12);
  });
});

// The label was tied to its switch and toggled the option itself as well: one click, two changes, and nothing changed.
describe("Invert colors", () => {
  function Harness({ seen }: { seen: (invert: boolean) => void }) {
    const [options, setOptions] = useState(OPTIONS);
    return (
      <ImageCellSettings
        options={options}
        updateOption={(key, value) => {
          if (key === "invert") seen(value as boolean);
          setOptions((prev) => ({ ...prev, [key]: value }));
        }}
        picker={IDLE_PICKER}
        startPicker={jest.fn()}
        cancelPicker={jest.fn()}
      />
    );
  }

  it("is turned on by one click on its label, and stays on", () => {
    const seen = jest.fn();
    render(<Harness seen={seen} />);
    expect(screen.getByRole("switch", { name: "Invert colors" })).toHaveAttribute("aria-checked", "false");

    fireEvent.click(screen.getByText("Invert colors"));

    expect(seen.mock.calls).toEqual([[true]]);
    expect(screen.getByRole("switch", { name: "Invert colors" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("how the sheet is laid out", () => {
  function mount() {
    render(
      <ImageLayoutSettings
        options={OPTIONS}
        updateOption={jest.fn()}
        gridLineOffsetX={13}
        gridLineOffsetY={14}
        setGridLineOffsetX={jest.fn()}
        setGridLineOffsetY={jest.fn()}
        picker={IDLE_PICKER}
        startPicker={jest.fn()}
        cancelPicker={jest.fn()}
        suggestedSizes={[]}
      />,
    );
  }

  it("ties the character's width and height and the rotation to their fields", () => {
    mount();

    expect([field("Char Width"), field("Char Height"), field("Rotation")]).toEqual(["9", "11", "2"]);
  });

  it("names the alignment lines' pair of fields by its heading", () => {
    mount();

    expect([inGroup("Grid Line Offset", "X"), inGroup("Grid Line Offset", "Y")]).toEqual(["13", "14"]);
  });

  it("names the character size's presets as a group", () => {
    mount();

    expect(screen.getByRole("group", { name: "Character Size" })).toBeInTheDocument();
  });
});
