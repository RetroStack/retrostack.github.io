/**
 * The form's "ROM Chip" label names the chip's box.
 *
 * It pointed at an id nothing had: a click on the words did nothing, and the
 * box was heard as its placeholder.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { MetadataFormFields } from "../MetadataFormFields";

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

it("names the character set's chip box, which takes what is typed under that name", () => {
  const onChipChange = jest.fn();
  render(<MetadataFormFields {...fields} onChipChange={onChipChange} idPrefix="edit" />);

  const box = screen.getByLabelText("ROM Chip");
  expect(box).toHaveAttribute("id", "edit-chip");
  fireEvent.change(box, { target: { value: "2513" } });

  expect(onChipChange).toHaveBeenCalledWith("2513");
});
