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
  function open() {
    const onRecover = jest.fn();
    const onDiscard = jest.fn();
    render(
      <RecoverChangesDialog
        isOpen
        message="We found unsaved changes from a previous session. Would you like to recover them?"
        details="Last saved: yesterday"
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

  it("recovers through the Recover button", async () => {
    const { onRecover } = open();

    await userEvent.click(screen.getByRole("button", { name: "Recover" }));

    expect(onRecover).toHaveBeenCalledTimes(1);
  });
});
