/**
 * Enter and Escape in the editor's dialogs: what each key reaches.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toasts } from "@/core/lib/__tests__/moduleMocks";
import { NotesModal } from "../NotesModal";
import { ResizeModal } from "../ResizeModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

beforeEach(() => {
  toasts.length = 0;
});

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

/*
 * A note was saved by Ctrl+Enter and by nothing else, and the dialog said
 * "Ctrl+Enter to save" on every machine. A Mac's key for it is Command.
 */
describe("the Notes dialog's key for saving", () => {
  function open(onAdd = jest.fn(async () => true), onUpdate = jest.fn(async () => true)) {
    render(
      <NotesModal
        isOpen
        onClose={jest.fn()}
        notes={[{ id: "n1", text: "Check the descenders", createdAt: 0, updatedAt: 0 }]}
        loading={false}
        loadError={null}
        actionError={null}
        onRetry={jest.fn()}
        characterSetName="Set"
        onAdd={onAdd}
        onUpdate={onUpdate}
        onDelete={jest.fn(async () => true)}
      />,
    );
    return { onAdd, onUpdate };
  }

  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Command", { metaKey: true }],
  ])("adds a note on %s+Enter", (_key, chord) => {
    const { onAdd } = open();
    const box = screen.getByPlaceholderText("Type your note here...");
    fireEvent.change(box, { target: { value: "Another" } });

    fireEvent.keyDown(box, { key: "Enter", ...chord });

    expect(onAdd).toHaveBeenCalledWith("Another");
  });

  it("saves a note being edited on Command+Enter as on Ctrl+Enter", () => {
    const { onUpdate } = open();
    fireEvent.click(screen.getByTitle("Edit"));
    const editor = screen.getByDisplayValue("Check the descenders");
    fireEvent.change(editor, { target: { value: "Check the ascenders" } });

    fireEvent.keyDown(editor, { key: "Enter", metaKey: true });

    expect(onUpdate).toHaveBeenCalledWith("n1", "Check the ascenders");
  });

  it("does not add a note on Enter alone, which starts a line", () => {
    const { onAdd } = open();
    const box = screen.getByPlaceholderText("Type your note here...");
    fireEvent.change(box, { target: { value: "Another" } });

    fireEvent.keyDown(box, { key: "Enter" });

    expect(onAdd).not.toHaveBeenCalled();
  });

  it("names the key as this machine's keyboard has it", () => {
    const platform = jest.spyOn(window.navigator, "platform", "get");
    platform.mockReturnValue("MacIntel");
    open();
    expect(screen.getByText("Cmd+Enter to save")).toBeInTheDocument();
    platform.mockRestore();
  });
});

// A note's deletion is asked about in its row, and was answered without a word.
describe("a note's deletion", () => {
  function open(onDelete: (id: string) => Promise<boolean>) {
    render(
      <NotesModal
        isOpen
        onClose={jest.fn()}
        notes={[{ id: "n1", text: "Check the descenders", createdAt: 0, updatedAt: 0 }]}
        loading={false}
        loadError={null}
        actionError={null}
        onRetry={jest.fn()}
        characterSetName="Set"
        onAdd={jest.fn(async () => true)}
        onUpdate={jest.fn(async () => true)}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(screen.getByTitle("Delete"));
  }

  it("is said once it is confirmed and done", async () => {
    const onDelete = jest.fn(async () => true);
    open(onDelete);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(toasts).toContainEqual({ kind: "success", message: "Note deleted" }));
    expect(onDelete).toHaveBeenCalledWith("n1");
  });

  it("is not said when the question is cancelled", () => {
    const onDelete = jest.fn(async () => true);
    open(onDelete);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onDelete).not.toHaveBeenCalled();
    expect(toasts).toEqual([]);
  });

  it("is not said when the note could not be deleted", async () => {
    const onDelete = jest.fn(async () => false);
    open(onDelete);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(onDelete).toHaveBeenCalled());
    expect(toasts).toEqual([]);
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
