import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DatabaseCorruptionDialog } from "../DatabaseCorruptionDialog";
import { BUILD_ID } from "@/core/lib/support/issueUrl";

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

  /*
   * A reset of the file store deletes every file, and the dialog said to
   * download what is needed first: from a page that gave out one file at a
   * time.
   */
  describe("before a reset that deletes the files", () => {
    it("offers everything in Files as one download, and says what was saved", async () => {
      const onDownloadFiles = jest.fn().mockResolvedValue(12);
      const onReset = jest.fn();
      render(<DatabaseCorruptionDialog isOpen onReset={onReset} resetEffects={EFFECTS} onDownloadFiles={onDownloadFiles} />);

      await userEvent.click(screen.getByRole("button", { name: "Download Everything in Files" }));

      expect(onDownloadFiles).toHaveBeenCalledTimes(1);
      expect(await screen.findByText('Downloaded 12 files as "retrostack-files.zip".')).toHaveAttribute("role", "status");
      // Saving them is not resetting: that is still the user's to choose.
      expect(onReset).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Reset Database" })).toBeEnabled();
    });

    it("says so when the files cannot be read, which is when a download cannot save them", async () => {
      const onDownloadFiles = jest.fn().mockRejectedValue(new Error("The database could not be opened."));
      render(<DatabaseCorruptionDialog isOpen onReset={jest.fn()} resetEffects={EFFECTS} onDownloadFiles={onDownloadFiles} />);

      await userEvent.click(screen.getByRole("button", { name: "Download Everything in Files" }));

      expect(await screen.findByText("The files could not be read, so nothing was downloaded: The database could not be opened.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Download Everything in Files" })).toBeEnabled();
    });

    it("shows that it is working, and cannot be started twice", async () => {
      let finish!: (files: number) => void;
      const onDownloadFiles = jest.fn(() => new Promise<number>((resolve) => (finish = resolve)));
      render(<DatabaseCorruptionDialog isOpen onReset={jest.fn()} resetEffects={EFFECTS} onDownloadFiles={onDownloadFiles} />);

      await userEvent.click(screen.getByRole("button", { name: "Download Everything in Files" }));

      expect(screen.getByRole("button", { name: "Downloading..." })).toBeDisabled();
      finish(1);
      expect(await screen.findByText('Downloaded 1 file as "retrostack-files.zip".')).toHaveAttribute("role", "status");
      expect(onDownloadFiles).toHaveBeenCalledTimes(1);
    });

    it("makes no such offer for a reset that leaves the files alone", () => {
      render(<DatabaseCorruptionDialog isOpen onReset={jest.fn()} resetEffects={EFFECTS} />);

      expect(screen.queryByRole("button", { name: "Download Everything in Files" })).toBeNull();
    });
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

/*
 * The dialog said the database failed and gave its message. A report of it
 * had nothing of the build, the browser or how the storage stands.
 */
describe("the details for a report", () => {
  it("are copied from the dialog, with what the storage said", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<DatabaseCorruptionDialog isOpen errorMessage="The object store is missing" onReset={jest.fn()} resetEffects={["Delete every file"]} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy Details" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toContain(`Build: ${BUILD_ID}`);
    expect(copied).toContain("Database: retrostack-web, version");
    expect(copied).toContain("Error: Error: The object store is missing");
  });
});
