/*
 * What a property field says when it will not take what was typed. A
 * reference that is not one only turned the field red; a number out of range
 * was changed to another, or put back, without a word; and no field's label
 * was its label to a screen reader.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { ConfigRow } from "@/tools/logic/components/property-panel/ConfigRow";
import { StringArrayConfigRow } from "@/tools/logic/components/property-panel/StringArrayConfigRow";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import { REF_RULE, isValidRef, normalizeRef } from "@/tools/logic/lib/config-values";

function refRow(onChange = jest.fn()) {
  render(<ConfigRow label="ref" value="U1" onChange={onChange} validate={isValidRef} transform={normalizeRef} invalidMessage={REF_RULE} placeholder="e.g., U1" />);
  return { onChange, field: screen.getByLabelText("Ref") as HTMLInputElement };
}

describe("a reference field", () => {
  it("is found by its label", () => {
    expect(refRow().field).toHaveAttribute("type", "text");
  });

  it("says the rule under the field while what is typed is not a reference", () => {
    const { field } = refRow();
    fireEvent.change(field, { target: { value: "U" } });

    const rule = screen.getByText("A reference is 1-3 letters then a number, such as U1 or IC2.");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAttribute("aria-describedby", rule.id);
  });

  it("takes the rule away once it is one, and commits it in capitals", () => {
    const { field, onChange } = refRow();
    fireEvent.change(field, { target: { value: "U" } });
    fireEvent.change(field, { target: { value: "ic2" } });

    expect(screen.queryByText(REF_RULE)).toBeNull();
    expect(field).not.toHaveAttribute("aria-invalid");
    fireEvent.blur(field);
    expect(onChange).toHaveBeenCalledWith("IC2");
  });

  it("does not commit what is not a reference, and keeps saying why", () => {
    const { field, onChange } = refRow();
    fireEvent.change(field, { target: { value: "1U" } });
    fireEvent.blur(field);

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(REF_RULE)).toBeInTheDocument();
  });
});

describe("a number field", () => {
  function numberRow(value: number, metadata: { type: "integer" | "number"; min?: number; max?: number }) {
    const onChange = jest.fn();
    render(<ConfigRow label="width" value={value} onChange={onChange} metadata={metadata} />);
    return { onChange, field: screen.getByLabelText("Width") as HTMLInputElement };
  }

  it("is found by its label", () => {
    expect(numberRow(4, { type: "integer", min: 1, max: 8 }).field).toHaveAttribute("type", "number");
  });

  it("says so when it brings a number into its range, and what the range is", () => {
    const { field, onChange } = numberRow(4, { type: "integer", min: 1, max: 8 });
    fireEvent.change(field, { target: { value: "12" } });
    fireEvent.blur(field);

    expect(onChange).toHaveBeenCalledWith(8);
    const note = screen.getByRole("status");
    expect(note).toHaveTextContent("Set to 8: this takes a whole number from 1 to 8.");
    expect(field).toHaveAttribute("aria-describedby", note.id);
  });

  it("says so when it rounds to a whole number", () => {
    const { field, onChange } = numberRow(4, { type: "integer" });
    fireEvent.change(field, { target: { value: "2.6" } });
    fireEvent.blur(field);

    expect(onChange).toHaveBeenCalledWith(3);
    expect(screen.getByRole("status")).toHaveTextContent("Set to 3: this takes a whole number.");
  });

  it("says so when it puts the value back because nothing usable was typed", () => {
    const { field, onChange } = numberRow(4, { type: "number", min: 0 });
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.blur(field);

    expect(onChange).not.toHaveBeenCalled();
    expect(field.value).toBe("4");
    expect(screen.getByRole("status")).toHaveTextContent("Left at 4: this takes a number of 0 or more.");
  });

  it("says nothing of a number it takes as typed", () => {
    const { field, onChange } = numberRow(4, { type: "integer", min: 1, max: 8 });
    fireEvent.change(field, { target: { value: "6" } });
    fireEvent.blur(field);

    expect(onChange).toHaveBeenCalledWith(6);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("takes the note away when the field is typed in again", () => {
    const { field } = numberRow(4, { type: "integer", min: 1, max: 8 });
    fireEvent.change(field, { target: { value: "12" } });
    fireEvent.blur(field);
    expect(screen.getByRole("status")).toBeInTheDocument();

    fireEvent.change(field, { target: { value: "5" } });
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("a slider field", () => {
  it("is found by its label", () => {
    render(<ConfigRow label="dutyCycle" value={0.25} onChange={() => {}} metadata={{ type: "percentage" }} />);
    expect(screen.getByLabelText("Duty Cycle")).toHaveAttribute("type", "range");
  });
});

/*
 * A setting that takes one of a few values was a text field that took
 * anything: an Edge Detector's mode typed as "rise" never fired. And what
 * each setting is for, which some thirty devices say, was shown to agents
 * and to nobody at the panel.
 */
describe("a setting that takes one of a few values", () => {
  const MODE = getDeviceDefinition("EDGE_DETECTOR")!.getConfigMetadata!().mode;

  it("is a list of them with its description under it: the Edge Detector's three modes", () => {
    render(<ConfigRow label="mode" value="falling" onChange={jest.fn()} metadata={MODE} />);

    const list = screen.getByRole("button", { name: "Edge Type" });
    expect(list).toHaveTextContent("falling");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("rising = LOW→HIGH, falling = HIGH→LOW, both = either")).toBeVisible();

    fireEvent.click(list);
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["rising", "falling", "both"]);
  });

  it("sets the value chosen", () => {
    const onChange = jest.fn();
    render(<ConfigRow label="mode" value="rising" onChange={onChange} metadata={MODE} />);

    fireEvent.click(screen.getByRole("button", { name: "Edge Type" }));
    fireEvent.click(screen.getByRole("option", { name: "both" }));

    expect(onChange).toHaveBeenCalledWith("both");
  });

  it("shows none chosen for a value that is not one of them, as an older file may hold", () => {
    render(<ConfigRow label="mode" value="rise" onChange={jest.fn()} metadata={MODE} />);

    expect(screen.getByRole("button", { name: "Edge Type" })).toHaveTextContent("Choose");
  });
});

describe("a setting's description", () => {
  it("is under a text, a number and a switch alike, and is the row's tooltip", () => {
    const { container } = render(
      <>
        <ConfigRow label="name" value="A" onChange={jest.fn()} metadata={{ type: "string", description: "What the net is called" }} />
        <ConfigRow label="period" value={4} onChange={jest.fn()} metadata={{ type: "integer", min: 2, description: "Ticks in one cycle" }} />
        <ConfigRow label="latched" value={true} onChange={jest.fn()} metadata={{ type: "boolean", description: "Holds its value until reset" }} />
      </>,
    );

    for (const description of ["What the net is called", "Ticks in one cycle", "Holds its value until reset"]) {
      expect(screen.getByText(description)).toBeVisible();
      expect(container.querySelector(`[title="${description}"]`)).toContainElement(screen.getByText(description));
    }
    // The field is still found by its label, and is inside the row the tooltip is on.
    expect(container.querySelector('[title="Ticks in one cycle"]')).toContainElement(screen.getByLabelText("Period"));
  });

  it("is not made up for a setting that has none", () => {
    const { container } = render(<ConfigRow label="period" value={4} onChange={jest.fn()} metadata={{ type: "integer", min: 2 }} />);

    expect(container.querySelector("[title]")).toBeNull();
    expect(container.textContent).toBe("Period");
  });

  // Each box of a list stood beside its number and had no name.
  it("names each box of a list by the list and its place in it", () => {
    render(<StringArrayConfigRow label="pinNames" value={["A", "B"]} onChange={jest.fn()} />);

    expect(screen.getByRole("textbox", { name: "Pin Names 0" })).toHaveValue("A");
    expect(screen.getByRole("textbox", { name: "Pin Names 1" })).toHaveValue("B");
  });

  it("is under a list of names as well", () => {
    const { container } = render(<StringArrayConfigRow label="pinNames" value={["A", "B"]} onChange={jest.fn()} metadata={{ type: "string-array", description: "One name for each line of the bus" }} />);

    expect(screen.getByText("One name for each line of the bus")).toBeVisible();
    expect(container.querySelector('[title="One name for each line of the bus"]')).not.toBeNull();
  });
});
