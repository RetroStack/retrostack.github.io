import { act, renderHook } from "@testing-library/react";
import { useUnsavedBackGuard, type UnsavedBackGuardOptions } from "../useUnsavedBackGuard";

function guard(options: Partial<UnsavedBackGuardOptions> = {}) {
  const leave = jest.fn();
  const hook = renderHook((props: Partial<UnsavedBackGuardOptions>) => useUnsavedBackGuard({ leave, ...props }), {
    initialProps: options,
  });
  return { ...hook, leave };
}

describe("useUnsavedBackGuard", () => {
  it("leaves at once with nothing unsaved", () => {
    const { result, leave } = guard();

    act(() => result.current.handleBack());

    expect(leave).toHaveBeenCalledTimes(1);
    expect(result.current.dialogProps.isOpen).toBe(false);
  });

  it("asks instead of leaving when there are unsaved changes", () => {
    const { result, leave } = guard({ isDirty: true });

    act(() => result.current.handleBack());

    expect(leave).not.toHaveBeenCalled();
    expect(result.current.dialogProps).toMatchObject({
      isOpen: true,
      title: "Unsaved Changes",
      confirmLabel: "Leave",
      cancelLabel: "Stay",
      variant: "danger",
    });
    expect(result.current.dialogProps.message).toMatch(/will be lost/);
  });

  it("stays, and closes the question, on cancel", () => {
    const onUnsavedConfirm = jest.fn();
    const { result, leave } = guard({ isDirty: true, onUnsavedConfirm });
    act(() => result.current.handleBack());

    act(() => result.current.dialogProps.onCancel());

    expect(result.current.dialogProps.isOpen).toBe(false);
    expect(leave).not.toHaveBeenCalled();
    expect(onUnsavedConfirm).not.toHaveBeenCalled();
  });

  it("tells the page, then leaves, on confirm", () => {
    const order: string[] = [];
    const hook = renderHook(() =>
      useUnsavedBackGuard({ isDirty: true, onUnsavedConfirm: () => order.push("confirmed"), leave: () => order.push("left") }),
    );
    act(() => hook.result.current.handleBack());

    act(() => hook.result.current.dialogProps.onConfirm());

    expect(order).toEqual(["confirmed", "left"]);
    expect(hook.result.current.dialogProps.isOpen).toBe(false);
  });

  it("does not ask when the page turned the question off", () => {
    const { result, leave } = guard({ isDirty: true, showUnsavedWarning: false });

    act(() => result.current.handleBack());

    expect(leave).toHaveBeenCalledTimes(1);
  });

  it("asks in the page's words when it gives them", () => {
    const { result } = guard({ isDirty: true, unsavedWarningTitle: "Leave the editor?", unsavedWarningMessage: "Kept in the document." });

    expect(result.current.dialogProps).toMatchObject({ title: "Leave the editor?", message: "Kept in the document." });
  });
});
