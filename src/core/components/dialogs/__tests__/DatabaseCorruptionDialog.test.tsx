import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DatabaseCorruptionDialog } from "../DatabaseCorruptionDialog";

describe("DatabaseCorruptionDialog", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("names exactly what the tool stores, taken from its configuration", () => {
    render(
      <DatabaseCorruptionDialog isOpen errorMessage="boom" onReset={jest.fn()} itemNoun="character sets" />
    );

    expect(screen.getByText(/delete all locally stored character sets/i)).toBeInTheDocument();
    expect(screen.getByText(/any custom character sets you created will be lost/i)).toBeInTheDocument();
    expect(screen.getByText(/error: boom/i)).toBeInTheDocument();
  });

  it("tells the user when the last resort removes every tool's data", () => {
    render(<DatabaseCorruptionDialog isOpen onReset={jest.fn()} itemNoun="binary documents" />);

    expect(screen.getByText(/too damaged to repair in place/i)).toBeInTheDocument();
  });

  it("runs the reset and shows progress while it is pending", async () => {
    let finish: () => void = () => undefined;
    const onReset = jest.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    render(<DatabaseCorruptionDialog isOpen onReset={onReset} itemNoun="character sets" />);

    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("button", { name: /resetting/i })).toBeInTheDocument();
    finish();
  });

  it("recovers the button when the reset is rejected, instead of spinning forever", async () => {
    const onReset = jest.fn().mockRejectedValue(new Error("The database is still open in another tab."));
    render(<DatabaseCorruptionDialog isOpen onReset={onReset} itemNoun="character sets" />);

    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));

    await waitFor(() => expect(screen.getByRole("button", { name: /reset database/i })).toBeEnabled());
    expect(screen.queryByRole("button", { name: /resetting/i })).not.toBeInTheDocument();
  });
});
