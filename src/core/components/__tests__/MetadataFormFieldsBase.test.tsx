import { render, screen, fireEvent } from "@testing-library/react";
import { MetadataFormFieldsBase } from "@/core/components/MetadataFormFieldsBase";

function renderForm(overrides: Partial<React.ComponentProps<typeof MetadataFormFieldsBase>> = {}) {
  const handlers = {
    onNameChange: jest.fn(),
    onDescriptionChange: jest.fn(),
    onManufacturerChange: jest.fn(),
    onSystemChange: jest.fn(),
    onLocaleChange: jest.fn(),
    onSourceChange: jest.fn(),
  };
  const view = render(
    <MetadataFormFieldsBase
      name="Charset"
      description=""
      manufacturer=""
      system=""
      locale=""
      source=""
      chipSelect={<div data-testid="chip-slot">chip selector</div>}
      {...handlers}
      {...overrides}
    />,
  );
  return { ...view, handlers };
}

describe("MetadataFormFieldsBase", () => {
  // "Manufacturer & System" was a label of nothing: the two lists under it were heard without it.
  it("names the manufacturer's and the system's lists as a group, by the heading over them", () => {
    renderForm({ idPrefix: "edit" });

    const group = screen.getByRole("group", { name: "Manufacturer & System" });
    expect(group.querySelectorAll("button, input").length).toBeGreaterThan(0);
    expect(group).not.toContainElement(screen.getByLabelText("Locale"));
  });

  it("labels every field by the id prefix and forwards edits", () => {
    const { handlers } = renderForm({ idPrefix: "edit" });

    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "New name" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Notes" } });
    fireEvent.change(screen.getByLabelText("Locale"), { target: { value: "German" } });
    fireEvent.change(screen.getByLabelText("Source"), { target: { value: "bitsavers" } });

    expect(handlers.onNameChange).toHaveBeenCalledWith("New name");
    expect(handlers.onDescriptionChange).toHaveBeenCalledWith("Notes");
    expect(handlers.onLocaleChange).toHaveBeenCalledWith("German");
    expect(handlers.onSourceChange).toHaveBeenCalledWith("bitsavers");
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute("id", "edit-name");
  });

  it("renders the tool's chip selector under the ROM Chip label", () => {
    renderForm();
    expect(screen.getByText("ROM Chip")).toBeInTheDocument();
    expect(screen.getByTestId("chip-slot")).toBeInTheDocument();
  });

  it("shows the tags field only when a tags handler is supplied", () => {
    const { rerender } = renderForm();
    expect(screen.queryByText("Tags")).not.toBeInTheDocument();

    rerender(
      <MetadataFormFieldsBase
        name=""
        description=""
        manufacturer=""
        system=""
        locale=""
        source=""
        chipSelect={null}
        onNameChange={jest.fn()}
        onDescriptionChange={jest.fn()}
        onManufacturerChange={jest.fn()}
        onSystemChange={jest.fn()}
        onLocaleChange={jest.fn()}
        onSourceChange={jest.fn()}
        tags={["c64"]}
        onTagsChange={jest.fn()}
      />,
    );
    expect(screen.getByText("Tags")).toBeInTheDocument();
    expect(screen.getByText("c64")).toBeInTheDocument();
  });

  it("applies the per-tool copy and compact spacing", () => {
    const { container } = renderForm({
      compact: true,
      namePlaceholder: "My Binary ROM",
      sourceLabel: "Source / Attribution",
      sourcePlaceholder: "yourself",
    });
    expect(container.firstChild).toHaveClass("space-y-4");
    expect(screen.getByPlaceholderText("My Binary ROM")).toBeInTheDocument();
    expect(screen.getByLabelText("Source / Attribution")).toHaveAttribute("placeholder", "yourself");
  });
});
