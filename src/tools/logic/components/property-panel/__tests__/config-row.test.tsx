/*
 * What a property field says when it will not take what was typed. A
 * reference that is not one only turned the field red; a number out of range
 * was changed to another, or put back, without a word; and no field's label
 * was its label to a screen reader.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { ConfigRow } from "@/tools/logic/components/property-panel/ConfigRow";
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
 * A Breakpoint's trigger mode was a text field that took anything, and the
 * device read whatever was not "edge" as level.
 */
describe("a setting that takes one of a few values", () => {
  const MODE = { type: "string" as const, label: "Trigger Mode", choices: ["level", "edge"] };

  it("is a list of those values, found by its label, showing the one in use", () => {
    render(<ConfigRow label="edgeMode" value="edge" onChange={jest.fn()} metadata={MODE} />);

    const list = screen.getByRole("button", { name: "Trigger Mode" });
    expect(list).toHaveTextContent("edge");
    expect(screen.queryByRole("textbox")).toBeNull();

    fireEvent.click(list);
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["level", "edge"]);
  });

  it("sets the value chosen", () => {
    const onChange = jest.fn();
    render(<ConfigRow label="edgeMode" value="level" onChange={onChange} metadata={MODE} />);

    fireEvent.click(screen.getByRole("button", { name: "Trigger Mode" }));
    fireEvent.click(screen.getByRole("option", { name: "edge" }));

    expect(onChange).toHaveBeenCalledWith("edge");
  });
});
