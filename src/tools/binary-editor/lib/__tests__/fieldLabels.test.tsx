/**
 * Every label in the Binary ROM Editor names a field.
 *
 * 27 were text over a field and tied to none: the export page's options, the
 * bookmark form, and the fields of Save As, Go to Offset, Search and Share.
 */
import { render, screen, within } from "@testing-library/react";
import { looseLabels } from "@/core/lib/__tests__/looseLabels";
import { GoToOffsetModal } from "@/tools/binary-editor/views/edit/modals/GoToOffsetModal";
import { SaveAsModal } from "@/tools/binary-editor/views/edit/modals/SaveAsModal";

it("has no label that names no field", () => {
  expect(looseLabels("src/tools/binary-editor")).toEqual([]);
});

describe("Save As", () => {
  it("ties Name and Description to their fields", () => {
    render(<SaveAsModal isOpen onClose={jest.fn()} currentName="Kernal" onCheckNameExists={async () => false} onSave={async () => {}} />);

    expect(screen.getByLabelText("Name")).toHaveValue("Kernal (copy)");
    expect(screen.getByLabelText("Description (optional)").tagName).toBe("TEXTAREA");
  });
});

describe("Go to Offset", () => {
  it("ties Offset to its field, and names the two formats as a group", () => {
    render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={jest.fn()} dataLength={4096} />);

    expect(screen.getByLabelText("Offset").tagName).toBe("INPUT");
    expect(within(screen.getByRole("group", { name: "Input Format" })).getAllByRole("button")).toHaveLength(2);
  });
});
