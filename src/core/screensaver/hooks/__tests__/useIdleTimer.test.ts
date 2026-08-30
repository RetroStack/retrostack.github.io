import { act, renderHook } from "@testing-library/react";
import { useIdleTimer } from "../useIdleTimer";

const TIMEOUT = 10_000;
const POLL = 1000;

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("useIdleTimer", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setHidden(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("fires once the timeout has elapsed", () => {
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

    act(() => {
      jest.advanceTimersByTime(TIMEOUT + POLL);
    });
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("does not fire before the timeout", () => {
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

    act(() => {
      jest.advanceTimersByTime(TIMEOUT - POLL);
    });
    expect(onIdle).not.toHaveBeenCalled();
  });

  it.each(["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"])(
    "restarts the countdown on %s",
    (type) => {
      const onIdle = jest.fn();
      renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

      act(() => {
        jest.advanceTimersByTime(TIMEOUT - POLL);
        window.dispatchEvent(new Event(type));
        jest.advanceTimersByTime(TIMEOUT - POLL);
      });
      // Without the reset this stretch would have crossed the timeout twice.
      expect(onIdle).not.toHaveBeenCalled();

      // Just past a full timeout measured from the event, and no further.
      act(() => {
        jest.advanceTimersByTime(POLL * 2);
      });
      expect(onIdle).toHaveBeenCalledTimes(1);
    },
  );

  it("listens in the capture phase", () => {
    // Monaco stops propagation on the keys it recognises and React delegates
    // at the document, so a bubble-phase listener would miss a developer
    // typing in the editor and call them idle.
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

    const target = document.createElement("div");
    document.body.appendChild(target);
    target.addEventListener("keydown", (event) => event.stopPropagation());

    act(() => {
      jest.advanceTimersByTime(TIMEOUT - POLL);
      target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
      jest.advanceTimersByTime(TIMEOUT - POLL);
    });

    expect(onIdle).not.toHaveBeenCalled();
    target.remove();
  });

  it("costs one poll however much activity there is", () => {
    // A thousand pointermoves must not become a thousand timer re-arms.
    const onIdle = jest.fn();
    const setInterval = jest.spyOn(window, "setInterval");
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

    act(() => {
      for (let i = 0; i < 500; i++) window.dispatchEvent(new Event("pointermove"));
    });

    expect(setInterval).toHaveBeenCalledTimes(1);
    setInterval.mockRestore();
  });

  it("never fires while the tab is hidden", () => {
    // A background tab gets no animation frames and its audio would play
    // unseen.
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

    act(() => {
      setHidden(true);
      jest.advanceTimersByTime(TIMEOUT * 5);
    });
    expect(onIdle).not.toHaveBeenCalled();
  });

  it("does not hand a returning tab a fresh countdown it has already served", () => {
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

    act(() => {
      setHidden(true);
      jest.advanceTimersByTime(TIMEOUT * 5);
      setHidden(false);
      jest.advanceTimersByTime(TIMEOUT + POLL);
    });
    // The hidden stretch does not count, but the visible stretch after it does.
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("does nothing when disabled", () => {
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: false, onIdle, pollMs: POLL }));

    act(() => {
      jest.advanceTimersByTime(TIMEOUT * 3);
    });
    expect(onIdle).not.toHaveBeenCalled();
  });

  it("re-arms after firing rather than firing every poll", () => {
    const onIdle = jest.fn();
    renderHook(() => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }));

    act(() => {
      jest.advanceTimersByTime(TIMEOUT + POLL);
      jest.advanceTimersByTime(POLL * 3);
    });
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("exposes a manual reset", () => {
    const onIdle = jest.fn();
    const { result } = renderHook(() =>
      useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }),
    );

    act(() => {
      jest.advanceTimersByTime(TIMEOUT - POLL);
      result.current.reset();
      jest.advanceTimersByTime(TIMEOUT - POLL);
    });
    expect(onIdle).not.toHaveBeenCalled();
  });

  it("uses the latest callback without re-registering its listeners", () => {
    const first = jest.fn();
    const second = jest.fn();
    const addEventListener = jest.spyOn(window, "addEventListener");
    const { rerender } = renderHook(
      ({ onIdle }) => useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }),
      { initialProps: { onIdle: first } },
    );
    const afterMount = addEventListener.mock.calls.length;

    rerender({ onIdle: second });
    expect(addEventListener.mock.calls.length).toBe(afterMount);

    act(() => {
      jest.advanceTimersByTime(TIMEOUT + POLL);
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    addEventListener.mockRestore();
  });

  it("removes every listener on unmount", () => {
    const onIdle = jest.fn();
    const removeEventListener = jest.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() =>
      useIdleTimer({ timeoutMs: TIMEOUT, enabled: true, onIdle, pollMs: POLL }),
    );

    unmount();

    const removed = removeEventListener.mock.calls.map((call) => call[0]);
    expect(removed).toEqual(
      expect.arrayContaining(["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"]),
    );

    act(() => {
      jest.advanceTimersByTime(TIMEOUT * 3);
    });
    expect(onIdle).not.toHaveBeenCalled();
    removeEventListener.mockRestore();
  });
});
