import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecoverChangesDialog } from "../RecoverChangesDialog";

/**
 * The prompt an editor shows when a previous session left unsaved changes.
 *
 * The autosave slot is the only copy of that work. Discarding it has to be a
 * choice somebody made, and Escape or a stray click on the backdrop is not one.
 */
describe("RecoverChangesDialog", () => {
  const EDITED = new Date(2026, 10, 21, 14, 30).getTime();

  function open() {
    const onRecover = jest.fn();
    const onDiscard = jest.fn();
    render(
      <RecoverChangesDialog
        isOpen
        message="We found unsaved changes from a previous session. Would you like to recover them?"
        lastEdited={EDITED}
        onRecover={onRecover}
        onDiscard={onDiscard}
      />,
    );
    return { onRecover, onDiscard };
  }

  it("stays open and deletes nothing when Escape is pressed", async () => {
    const { onRecover, onDiscard } = open();

    await userEvent.keyboard("{Escape}");

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(onDiscard).not.toHaveBeenCalled();
    expect(onRecover).not.toHaveBeenCalled();
  });

  it("stays open and deletes nothing when the backdrop is clicked", async () => {
    const { onRecover, onDiscard } = open();

    await userEvent.click(screen.getByRole("alertdialog").parentElement!.firstElementChild!);

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(onDiscard).not.toHaveBeenCalled();
    expect(onRecover).not.toHaveBeenCalled();
  });

  it("discards only through the Discard button, and says that it is for good", async () => {
    const { onDiscard } = open();

    expect(screen.getByText(/Discard deletes them for good\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));

    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it("says when the copy was last edited, in those words for every editor", () => {
    // It is the time of the last edit that was kept. One editor called it "Last saved", of work that was not.
    open();

    expect(screen.getByText(`Last edited: ${new Date(EDITED).toLocaleString()}`)).toBeInTheDocument();
    expect(screen.queryByText(/Last saved/)).toBeNull();
  });

  it("says nothing of a time it was not given", () => {
    render(<RecoverChangesDialog isOpen message="We found unsaved changes." onRecover={jest.fn()} onDiscard={jest.fn()} />);

    expect(screen.queryByText(/Last edited/)).toBeNull();
  });

  it("recovers through the Recover button", async () => {
    const { onRecover } = open();

    await userEvent.click(screen.getByRole("button", { name: "Recover" }));

    expect(onRecover).toHaveBeenCalledTimes(1);
  });
});
