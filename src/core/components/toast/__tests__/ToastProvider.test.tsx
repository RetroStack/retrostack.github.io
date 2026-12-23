/**
 * The toast provider: what `useToast` shows, and for how long.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider, type ToastContextType } from "../ToastProvider";
import { useToast } from "../useToast";

let toast!: ToastContextType;
function Grab({ onToast }: { onToast: (context: ToastContextType) => void }) {
  onToast(useToast());
  return null;
}

function mount() {
  render(
    <ToastProvider>
      <Grab onToast={(context) => (toast = context)} />
    </ToastProvider>,
  );
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => jest.runOnlyPendingTimers());
  jest.useRealTimers();
});

describe("ToastProvider", () => {
  it("shows a toast where the platform has no randomUUID, as a page served over plain HTTP has none", () => {
    // Every toast took its id from crypto.randomUUID, which a browser offers
    // only in a secure context: there, showing a toast threw.
    const own = Object.getOwnPropertyDescriptor(globalThis.crypto, "randomUUID");
    Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true, writable: true });
    try {
      mount();

      act(() => toast.error("Could not save the song"));
      act(() => toast.success("Saved"));

      expect(screen.getByText("Could not save the song")).toBeInTheDocument();
      expect(screen.getByText("Saved")).toBeInTheDocument();
    } finally {
      if (own) Object.defineProperty(globalThis.crypto, "randomUUID", own);
      else delete (globalThis.crypto as { randomUUID?: unknown }).randomUUID;
    }
  });

  it("takes a toast away after its duration", () => {
    mount();
    act(() => toast.info("Copied", 1000));
    expect(screen.getByText("Copied")).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(1000 + 300));

    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("takes a toast away when it is clicked", () => {
    mount();
    act(() => toast.info("Copied"));

    fireEvent.click(screen.getByText("Copied"));
    act(() => jest.advanceTimersByTime(300));

    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("keeps a toast with no duration until it is dismissed", () => {
    // "Reload to update" was gone after four seconds, read or not.
    mount();
    act(() => toast.info("A new version is available.", { duration: null }));

    act(() => jest.advanceTimersByTime(10 * 60 * 1000));
    expect(screen.getByText("A new version is available.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    act(() => jest.advanceTimersByTime(300));
    expect(screen.queryByText("A new version is available.")).toBeNull();
  });

  it("waits while the pointer is on it, and counts again from the start once it has left", () => {
    // The timer ran whatever the reader was doing: a toast could go while it was being read.
    mount();
    act(() => toast.info("Copied", 1000));
    const shown = screen.getByText("Copied").parentElement!;

    fireEvent.mouseEnter(shown);
    act(() => jest.advanceTimersByTime(60_000));
    expect(screen.getByText("Copied")).toBeInTheDocument();

    fireEvent.mouseLeave(shown);
    act(() => jest.advanceTimersByTime(900));
    expect(screen.getByText("Copied")).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(100 + 300));
    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("waits while the focus is inside it", () => {
    mount();
    act(() => toast.info("Copied", 1000));
    const dismiss = screen.getByRole("button", { name: "Dismiss" });

    fireEvent.focusIn(dismiss);
    act(() => jest.advanceTimersByTime(60_000));
    expect(screen.getByText("Copied")).toBeInTheDocument();

    fireEvent.focusOut(dismiss);
    act(() => jest.advanceTimersByTime(1000 + 300));
    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("carries an action, which runs once and takes the toast with it", () => {
    const onClick = jest.fn();
    mount();
    act(() => toast.info("A new version is available.", { duration: null, action: { label: "Reload", onClick } }));

    fireEvent.click(screen.getByRole("button", { name: "Reload" }));

    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(300));
    expect(screen.queryByText("A new version is available.")).toBeNull();
  });

  it("gives a longer message longer to be read", () => {
    const long = "The song could not be saved because the browser's storage is full. Free some space and save again.";
    mount();
    act(() => toast.error(long));
    act(() => toast.info("Copied"));

    // Four seconds is the least; seventy milliseconds a character beyond that.
    act(() => jest.advanceTimersByTime(4000 + 300));
    expect(screen.queryByText("Copied")).toBeNull();
    expect(screen.getByText(long)).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(long.length * 70 - 4000));
    expect(screen.queryByText(long)).toBeNull();
  });

  it("announces a success or a note politely, and an error or a warning at once", () => {
    // Every toast was an alert, which interrupts whatever a screen reader is saying.
    mount();
    act(() => {
      toast.success("Saved");
      toast.info("Copied");
      toast.error("Could not save");
      toast.warning("Storage is nearly full");
    });

    expect(screen.getAllByRole("status").map((element) => element.textContent)).toEqual(["Saved", "Copied"]);
    expect(screen.getAllByRole("alert").map((element) => element.textContent)).toEqual(["Could not save", "Storage is nearly full"]);
  });

  it("still takes a duration as its last argument, as every caller passes it", () => {
    mount();
    act(() => toast.showToast("Copied", "success", 500));

    act(() => jest.advanceTimersByTime(500 + 300));

    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("keeps the five most recent", () => {
    mount();

    act(() => {
      for (let i = 1; i <= 7; i++) toast.info(`Message ${i}`);
    });

    expect(screen.queryByText("Message 1")).toBeNull();
    expect(screen.queryByText("Message 2")).toBeNull();
    expect(screen.getByText("Message 3")).toBeInTheDocument();
    expect(screen.getByText("Message 7")).toBeInTheDocument();
  });
});
