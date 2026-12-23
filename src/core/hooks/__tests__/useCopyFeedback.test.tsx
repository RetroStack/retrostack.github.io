/**
 * useCopyFeedback: a button says "Copied" only for a copy that was made.
 */
import { act, renderHook } from "@testing-library/react";
import { useCopyFeedback } from "../useCopyFeedback";

function withClipboard(writeText: jest.Mock | undefined) {
  Object.defineProperty(navigator, "clipboard", { value: writeText ? { writeText } : undefined, configurable: true });
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  withClipboard(undefined);
});

describe("useCopyFeedback", () => {
  it("says copied once the text is on the clipboard, and stops saying it after a moment", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    withClipboard(writeText);
    const { result } = renderHook(() => useCopyFeedback(2000));
    expect(result.current.state).toBe("idle");

    let ok = false;
    await act(async () => {
      ok = await result.current.copy("C000");
    });

    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith("C000");
    expect(result.current.state).toBe("copied");

    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.state).toBe("idle");
  });

  it("does not say copied before the browser has answered", async () => {
    // Two panels set "copied" on the click, without waiting for the write.
    let land!: () => void;
    withClipboard(jest.fn(() => new Promise<void>((resolve) => (land = resolve))));
    const { result } = renderHook(() => useCopyFeedback());

    let pending!: Promise<boolean>;
    act(() => {
      pending = result.current.copy("C000");
    });
    expect(result.current.state).toBe("idle");

    await act(async () => {
      land();
      await pending;
    });
    expect(result.current.state).toBe("copied");
  });

  it("says it failed, with the reason, when nothing was copied", async () => {
    withClipboard(jest.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")));
    const { result } = renderHook(() => useCopyFeedback());

    let ok = true;
    await act(async () => {
      ok = await result.current.copy("C000");
    });

    expect(ok).toBe(false);
    expect(result.current.state).toBe("failed");
    expect(result.current.message).toBe("The browser refused access to the clipboard.");

    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.state).toBe("idle");
    expect(result.current.message).toBeNull();
  });

  it("counts its moment from the last copy when the button is pressed again", async () => {
    withClipboard(jest.fn().mockResolvedValue(undefined));
    const { result } = renderHook(() => useCopyFeedback(1000));

    await act(async () => void (await result.current.copy("a")));
    act(() => jest.advanceTimersByTime(800));
    await act(async () => void (await result.current.copy("b")));
    act(() => jest.advanceTimersByTime(800));

    expect(result.current.state).toBe("copied");
    act(() => jest.advanceTimersByTime(200));
    expect(result.current.state).toBe("idle");
  });

  it("leaves nothing running once the button is gone", async () => {
    withClipboard(jest.fn().mockResolvedValue(undefined));
    const { result, unmount } = renderHook(() => useCopyFeedback());
    await act(async () => void (await result.current.copy("a")));
    const running = jest.getTimerCount();

    unmount();

    // Its own timer is cleared, whatever else the test environment has scheduled.
    expect(jest.getTimerCount()).toBe(running - 1);
  });
});
