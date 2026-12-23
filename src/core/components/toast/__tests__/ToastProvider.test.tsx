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
