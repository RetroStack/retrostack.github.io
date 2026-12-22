/**
 * Edit Metadata, where a save can fail and where a set is built in.
 *
 * The modal closed whatever its save said, so "Failed to update info" was
 * toasted over a dialog that had gone. And for a built-in set, which the editor
 * opens read-only, every field was offered though none can be saved: only the
 * pin is the user's to set.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { MetadataEditModal } from "../MetadataEditModal";

const metadata = createMockCharacterSet({ metadata: { name: "Stock", manufacturer: "Acme" } }).metadata;

describe("Edit Metadata", () => {
  it("stays open when the save says it failed, and closes when it worked", async () => {
    const onClose = jest.fn();
    const outcomes = [false, true];
    const onSave = jest.fn(async () => outcomes.shift()!);
    render(<MetadataEditModal isOpen onClose={onClose} metadata={metadata} onSave={onSave} />);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("closes after a save that says nothing, as the library's does", async () => {
    const onClose = jest.fn();
    render(<MetadataEditModal isOpen onClose={onClose} metadata={metadata} onSave={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("offers a built-in set its pin alone, and says why", async () => {
    const onSave = jest.fn(async (_saved: Partial<typeof metadata>) => true);
    render(<MetadataEditModal isOpen onClose={() => {}} metadata={{ ...metadata, isBuiltIn: true }} onSave={onSave} pinOnly />);

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("This set is built in, so its details cannot be changed. Save a copy to change them. It can still be pinned.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]![0]).toMatchObject({ name: "Stock", manufacturer: "Acme", isPinned: true });
  });
});
