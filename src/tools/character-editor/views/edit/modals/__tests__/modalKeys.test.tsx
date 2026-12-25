/**
 * Enter and Escape in the editor's dialogs: what each key reaches.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { NotesModal } from "../NotesModal";
import { ResizeModal } from "../ResizeModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

/*
 * Enter confirmed a dialog whatever had the focus and whether or not its
 * button was enabled: on Cancel it applied the change it was cancelling, and
 * with nothing changed it "resized" the set to the size it had.
 */
describe("the Resize dialog under Enter", () => {
  function open() {
    const onResize = jest.fn();
    const onClose = jest.fn();
    render(<ResizeModal isOpen onClose={onClose} currentWidth={8} currentHeight={8} onResize={onResize} />);
    const [width, height] = screen.getAllByRole("spinbutton") as HTMLInputElement[];
    return { onResize, onClose, width, height };
  }

  it("applies a new size from a field", () => {
    const { onResize, width } = open();
    fireEvent.change(width, { target: { value: "12" } });

    fireEvent.keyDown(width, { key: "Enter" });

    expect(onResize).toHaveBeenCalledWith(12, 8, "tl");
  });

  it("does nothing with the size unchanged, as its disabled button does", () => {
    const { onResize, onClose, width } = open();

    fireEvent.keyDown(width, { key: "Enter" });

    expect(onResize).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves the size alone from Cancel, which is what Cancel is for", () => {
    const { onResize, width } = open();
    fireEvent.change(width, { target: { value: "12" } });

    fireEvent.keyDown(screen.getByRole("button", { name: "Cancel" }), { key: "Enter" });

    expect(onResize).not.toHaveBeenCalled();
  });
});

/*
 * A note that could not be added replaced the list with "Failed to load
 * notes" and locked Add: one error stood for a list that could not be read and
 * for an action on it that failed.
 */
describe("the Notes dialog when something fails", () => {
  const NOTE = { id: "n1", text: "Check the descenders", createdAt: 0, updatedAt: 0 };
  function notes(errors: { loadError?: string | null; actionError?: string | null }, onRetry = jest.fn()) {
    render(
      <NotesModal
        isOpen
        onClose={jest.fn()}
        notes={errors.loadError ? [] : [NOTE]}
        loading={false}
        loadError={errors.loadError ?? null}
        actionError={errors.actionError ?? null}
        onRetry={onRetry}
        characterSetName="Set"
        onAdd={jest.fn(async () => false)}
        onUpdate={jest.fn(async () => true)}
        onDelete={jest.fn(async () => true)}
      />,
    );
    return { onRetry };
  }
  const typeNote = () => fireEvent.change(screen.getByPlaceholderText("Type your note here..."), { target: { value: "Another" } });

  it("keeps the list and leaves Add usable after an action fails, and says why", () => {
    notes({ actionError: "Browser storage is full." });
    typeNote();

    expect(screen.getByText("Check the descenders")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Note" })).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Browser storage is full.");
    expect(screen.queryByRole("button", { name: "Try Again" })).toBeNull();
  });

  it("says the notes could not be loaded only when they could not, and offers to try again", () => {
    const { onRetry } = notes({ loadError: "Could not load the notes: store is unavailable" });
    typeNote();

    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the notes: store is unavailable");
    // Nothing is added to a list that could not be read.
    expect(screen.getByRole("button", { name: "Add Note" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("the Notes dialog under Escape", () => {
  // Escape in a note being edited went on to the dialog, which closed with the edit.
  it("gives up the edit of a note, and stays open", () => {
    const onClose = jest.fn();
    const onUpdate = jest.fn(async () => true);
    render(
      <NotesModal
        isOpen
        onClose={onClose}
        notes={[{ id: "n1", text: "Check the descenders", createdAt: 0, updatedAt: 0 }]}
        loading={false}
        loadError={null}
        actionError={null}
        onRetry={jest.fn()}
        characterSetName="Set"
        onAdd={jest.fn(async () => true)}
        onUpdate={onUpdate}
        onDelete={jest.fn(async () => true)}
      />,
    );
    fireEvent.click(screen.getByTitle("Edit"));
    const editor = screen.getByDisplayValue("Check the descenders");
    fireEvent.change(editor, { target: { value: "Something else" } });

    fireEvent.keyDown(editor, { key: "Escape" });

    expect(screen.queryByDisplayValue("Something else")).toBeNull();
    expect(screen.getByText("Check the descenders")).toBeInTheDocument();
    expect(onUpdate).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
