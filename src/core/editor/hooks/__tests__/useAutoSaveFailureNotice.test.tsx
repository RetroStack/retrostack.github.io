import { renderHook } from "@testing-library/react";
import { useAutoSaveFailureNotice } from "../useAutoSaveFailureNotice";

const error = jest.fn();
jest.mock("@/core/components/toast/useToast", () => ({
  // A new object every render, as a context value can be: the notice must not
  // take that for a reason to speak again.
  useToast: () => ({ error }),
}));

beforeEach(() => error.mockClear());

describe("useAutoSaveFailureNotice", () => {
  it("says nothing while auto-save works", () => {
    renderHook(() => useAutoSaveFailureNotice(false, "Not saved."));

    expect(error).not.toHaveBeenCalled();
  });

  it("says so once when auto-save starts failing, however long it goes on failing", () => {
    // Auto-save retries on a timer. A toast per attempt would bury the editor.
    const { rerender } = renderHook(({ failed }) => useAutoSaveFailureNotice(failed, "Not saved."), { initialProps: { failed: false } });

    rerender({ failed: true });
    rerender({ failed: true });
    rerender({ failed: true });

    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Not saved.");
  });

  it("says so again when it fails after having worked in between", () => {
    const { rerender } = renderHook(({ failed }) => useAutoSaveFailureNotice(failed, "Not saved."), { initialProps: { failed: true } });
    rerender({ failed: false });

    rerender({ failed: true });

    expect(error).toHaveBeenCalledTimes(2);
  });

  it("does not repeat itself because the reason's wording changed mid-failure", () => {
    const { rerender } = renderHook(({ message }) => useAutoSaveFailureNotice(true, message), { initialProps: { message: "Not saved: full." } });

    rerender({ message: "Not saved: still full." });

    expect(error).toHaveBeenCalledTimes(1);
  });
});
