/**
 * The Binary ROM Editor's dialogs, by their labels.
 *
 * 27 labels in the tool were text over a field and tied to none: the export
 * page's options, the bookmark form, and the fields of Save As, Go to Offset,
 * Search and Share. `src/app/__tests__/fieldLabels.test.ts` holds the whole
 * site to it; these are two of the dialogs as a user meets them.
 */
import { render, screen, within } from "@testing-library/react";
import { GoToOffsetModal } from "@/tools/binary-editor/views/edit/modals/GoToOffsetModal";
import { SaveAsModal } from "@/tools/binary-editor/views/edit/modals/SaveAsModal";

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
