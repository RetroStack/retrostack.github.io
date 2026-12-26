/**
 * The page lets its controls type on the machine: the on-screen keyboard of
 * a phone or a tablet has no keys that the window hears go down, so what it
 * sends is typed for it.
 */
import "@/tools/ide/testing/dom-setup";
import { act, renderHook } from "@testing-library/react";
import { useMachineTyping } from "@/tools/ide/lib/use-machine-typing";
import { TYPING_HOLD_MS } from "@/tools/ide/lib/type-keys";
import { createKeyboardHandler } from "@/tools/ide/lib/keyboard-handler";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import type { KeyboardConfig } from "@/tools/ide/lib/types/machine-config";

const MATRIX: KeyboardConfig = { type: "keyboard-matrix", componentId: "keyboard" };
const FRONT_PANEL: KeyboardConfig = { type: "front-panel", componentId: "panel" };

let sent: string[];
const worker = { send: (msg: { type: string; key: string }) => sent.push(`${msg.type === "keyDown" ? "down" : "up"} ${msg.key}`) };
const typeText = () => useActionsStore.getState().onTypeText;

beforeEach(() => {
  jest.useFakeTimers();
  sent = [];
  act(() => useEmulatorStore.getState().setRunState("running"));
});

afterEach(() => {
  jest.useRealTimers();
  act(() => useEmulatorStore.getState().setRunState("stopped"));
});

describe("typing on the machine from the page's controls", () => {
  it("is offered for a machine with a keyboard, and types what it is given", async () => {
    renderHook(() => useMachineTyping(MATRIX, createKeyboardHandler(MATRIX), worker));

    act(() => typeText()!("a\n"));
    await act(() => jest.advanceTimersByTimeAsync(4 * TYPING_HOLD_MS));

    expect(sent).toEqual(["down a", "up a", "down Enter", "up Enter"]);
  });

  it("is not offered for a machine with no keyboard, or one worked from a front panel, which takes no typed text", () => {
    const none = renderHook(() => useMachineTyping(undefined, null, worker));
    expect(typeText()).toBeNull();
    none.unmount();

    renderHook(() => useMachineTyping(FRONT_PANEL, createKeyboardHandler(FRONT_PANEL), worker));
    expect(typeText()).toBeNull();
  });

  it("types only while the machine runs, as keys pressed on a keyboard reach it only then", async () => {
    renderHook(() => useMachineTyping(MATRIX, createKeyboardHandler(MATRIX), worker));
    act(() => useEmulatorStore.getState().setRunState("paused"));

    act(() => typeText()!("a"));
    await act(() => jest.advanceTimersByTimeAsync(2 * TYPING_HOLD_MS));

    expect(sent).toEqual([]);
  });

  it("is withdrawn with the machine, and what was still to be typed on it is not typed on the next", async () => {
    const handler = createKeyboardHandler(MATRIX);
    const { rerender, unmount } = renderHook(({ keyboard }) => useMachineTyping(keyboard, keyboard ? handler : null, worker), { initialProps: { keyboard: MATRIX as KeyboardConfig | undefined } });

    act(() => typeText()!("abc"));
    await act(() => jest.advanceTimersByTimeAsync(0));
    rerender({ keyboard: undefined });
    await act(() => jest.advanceTimersByTimeAsync(6 * TYPING_HOLD_MS));

    expect(typeText()).toBeNull();
    expect(sent).toEqual(["down a", "up a"]);
    unmount();
  });
});
