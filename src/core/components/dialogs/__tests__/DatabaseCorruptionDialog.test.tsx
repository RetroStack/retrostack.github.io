import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DatabaseCorruptionDialog } from "../DatabaseCorruptionDialog";

const EFFECTS = ["Delete the snapshots of your character sets", "Delete the copy of unsaved changes kept for recovery"];

describe("DatabaseCorruptionDialog", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("lists what this tool's reset deletes, taken from its configuration, and nothing it does not", () => {
    render(<DatabaseCorruptionDialog isOpen errorMessage="boom" onReset={jest.fn()} resetEffects={EFFECTS} />);

    for (const effect of EFFECTS) expect(screen.getByText(effect)).toBeInTheDocument();
    expect(screen.queryByText(/delete all locally stored/i)).not.toBeInTheDocument();
    expect(screen.getByText(/error: boom/i)).toBeInTheDocument();
  });

  it("tells the user when the last resort removes every tool's data", () => {
    render(<DatabaseCorruptionDialog isOpen onReset={jest.fn()} resetEffects={EFFECTS} />);

    expect(screen.getByText(/too damaged to repair in place/i)).toBeInTheDocument();
  });

  it("offers a way out that deletes nothing: reloading, and Files to download from first", async () => {
    const onReset = jest.fn();
    const onReload = jest.fn();
    render(<DatabaseCorruptionDialog isOpen onReset={onReset} onReload={onReload} resetEffects={EFFECTS} />);

    expect(screen.getByRole("link", { name: "Files" }).getAttribute("href")).toMatch(/^\/tools\/files\/?$/);
    await userEvent.click(screen.getByRole("button", { name: "Reload Page" }));

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onReset).not.toHaveBeenCalled();
  });

  it("neither resets nor reloads on Escape or a click outside", async () => {
    const onReset = jest.fn();
    const onReload = jest.fn();
    render(<DatabaseCorruptionDialog isOpen onReset={onReset} onReload={onReload} resetEffects={EFFECTS} />);

    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("alertdialog").parentElement!.firstElementChild!);

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(onReset).not.toHaveBeenCalled();
    expect(onReload).not.toHaveBeenCalled();
  });

  it("runs the reset and shows progress while it is pending", async () => {
    let finish: () => void = () => undefined;
    const onReset = jest.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    render(<DatabaseCorruptionDialog isOpen onReset={onReset} resetEffects={EFFECTS} />);

    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("button", { name: /resetting/i })).toBeInTheDocument();
    finish();
  });

  it("says why a reset did not finish, and lets it be tried again", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const onReset = jest
      .fn()
      .mockRejectedValueOnce(new Error("The database is still open in another tab. Close other RetroStack tabs and try again."))
      .mockResolvedValueOnce(undefined);
    render(<DatabaseCorruptionDialog isOpen onReset={onReset} resetEffects={EFFECTS} />);

    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/still open in another tab/i);
    // In the storage log, by what the dialog was doing.
    expect(logged).toHaveBeenCalledWith("[storage] the reset from the corruption dialog did not finish:", expect.any(Error));
    logged.mockRestore();
    const retry = screen.getByRole("button", { name: "Try Again" });
    expect(retry).toBeEnabled();

    fireEvent.click(retry);
    await waitFor(() => expect(onReset).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});
