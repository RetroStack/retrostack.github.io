/**
 * The form's "ROM Chip" label names the chip's box.
 *
 * It pointed at an id nothing had: a click on the words did nothing, and the
 * box was heard as its placeholder.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { BinaryMetadataFormFields } from "../BinaryMetadataFormFields";

const fields = {
  name: "Set",
  onNameChange: jest.fn(),
  description: "",
  onDescriptionChange: jest.fn(),
  manufacturer: "",
  onManufacturerChange: jest.fn(),
  system: "",
  onSystemChange: jest.fn(),
  chip: "",
  locale: "",
  onLocaleChange: jest.fn(),
  source: "",
  onSourceChange: jest.fn(),
};

it("names the binary document's chip box, under its own form's prefix", () => {
  const onChipChange = jest.fn();
  render(<BinaryMetadataFormFields {...fields} onChipChange={onChipChange} />);

  const box = screen.getByLabelText("ROM Chip");
  expect(box).toHaveAttribute("id", "binary-metadata-chip");
  fireEvent.change(box, { target: { value: "27256" } });

  expect(onChipChange).toHaveBeenCalledWith("27256");
});
