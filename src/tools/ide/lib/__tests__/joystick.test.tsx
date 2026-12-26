/**
 * The joystick, from the hand to the machine: the on-screen stick, a gamepad,
 * and what both tell the machine.
 *
 * The joystick interface could be plugged in and nothing worked it: no panel,
 * nothing that read a gamepad, and nothing that told the machine where the
 * stick was.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import JoystickPanel from "@/tools/ide/components/emulator/JoystickPanel";
import { gamepadReading, useGamepadJoystick } from "@/tools/ide/lib/use-gamepad-joystick";
import { holdJoystick } from "@/tools/ide/lib/peripheral-actions";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { RELEASED, useJoystickStore } from "@/tools/ide/store/joystick-store";

let sent: unknown[];

beforeEach(() => {
  sent = [];
  useActionsStore.setState({ send: (command) => void sent.push(command) });
});

describe("holding the stick", () => {
  it("tells the machine what is held now, the rest as it was", () => {
    holdJoystick({ up: true });
    holdJoystick({ fire: true });

    expect(sent).toEqual([
      { type: "joystickState", ...RELEASED, up: true },
      { type: "joystickState", ...RELEASED, up: true, fire: true },
    ]);
    expect(useJoystickStore.getState().held).toEqual({ ...RELEASED, up: true, fire: true });
  });

  it("tells the machine nothing when nothing has changed", () => {
    holdJoystick({ left: true });
    holdJoystick({ left: true });

    expect(sent).toHaveLength(1);
  });

  it("remembers what is held while no machine is running, and tells no one", () => {
    useActionsStore.setState({ send: null });

    holdJoystick({ right: true });

    expect(useJoystickStore.getState().held.right).toBe(true);
  });
});

describe("the on-screen stick", () => {
  it("holds a direction for as long as its button is pressed", () => {
    render(<JoystickPanel />);
    const up = screen.getByRole("button", { name: "Up" });

    fireEvent.pointerDown(up);
    expect(up).toHaveAttribute("aria-pressed", "true");
    expect(sent.at(-1)).toEqual({ type: "joystickState", ...RELEASED, up: true });

    fireEvent.pointerUp(up);
    expect(up).toHaveAttribute("aria-pressed", "false");
    expect(sent.at(-1)).toEqual({ type: "joystickState", ...RELEASED });
  });

  it("lets go when the pointer leaves the button or is taken away", () => {
    render(<JoystickPanel />);
    const fire = screen.getByRole("button", { name: "Fire" });

    fireEvent.pointerDown(fire);
    fireEvent.pointerLeave(fire);
    expect(useJoystickStore.getState().held.fire).toBe(false);

    fireEvent.pointerDown(fire);
    fireEvent.pointerCancel(fire);
    expect(useJoystickStore.getState().held.fire).toBe(false);
  });

  it("is worked from the keyboard too: Space or Enter holds the focused button", () => {
    render(<JoystickPanel />);
    const left = screen.getByRole("button", { name: "Left" });

    fireEvent.keyDown(left, { key: " " });
    expect(useJoystickStore.getState().held.left).toBe(true);
    fireEvent.keyUp(left, { key: " " });
    expect(useJoystickStore.getState().held.left).toBe(false);

    fireEvent.keyDown(left, { key: "Enter" });
    fireEvent.blur(left);
    expect(useJoystickStore.getState().held.left).toBe(false);
  });

  it("shows what a gamepad or an agent holds", () => {
    render(<JoystickPanel />);

    act(() => holdJoystick({ down: true, right: true }));

    expect(screen.getByRole("button", { name: "Down" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Right" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Up" })).toHaveAttribute("aria-pressed", "false");
  });
});

/** A gamepad as the browser reports one. */
function gamepad({ axes = [0, 0], pressed = [] as number[] } = {}): Gamepad {
  return {
    connected: true,
    axes,
    buttons: Array.from({ length: 16 }, (_, index) => ({ pressed: pressed.includes(index), touched: false, value: pressed.includes(index) ? 1 : 0 })),
  } as unknown as Gamepad;
}

describe("a gamepad's reading", () => {
  it("is the left stick past half its travel, each way", () => {
    expect(gamepadReading(gamepad({ axes: [0, -1] }))).toEqual({ ...RELEASED, up: true });
    expect(gamepadReading(gamepad({ axes: [0.9, 0.9] }))).toEqual({ ...RELEASED, down: true, right: true });
    expect(gamepadReading(gamepad({ axes: [-0.6, 0.4] }))).toEqual({ ...RELEASED, left: true });
    expect(gamepadReading(gamepad({ axes: [0.3, -0.3] }))).toEqual(RELEASED);
  });

  it("is the direction pad as well, and any of the four face buttons for fire", () => {
    expect(gamepadReading(gamepad({ pressed: [12, 15] }))).toEqual({ ...RELEASED, up: true, right: true });
    expect(gamepadReading(gamepad({ pressed: [13, 14] }))).toEqual({ ...RELEASED, down: true, left: true });
    for (const button of [0, 1, 2, 3]) expect(gamepadReading(gamepad({ pressed: [button] })).fire).toBe(true);
  });

  it("is nothing held for a pad with no stick and few buttons", () => {
    expect(gamepadReading({ connected: true, axes: [], buttons: [] } as unknown as Gamepad)).toEqual(RELEASED);
  });
});

describe("reading a gamepad", () => {
  let pads: (Gamepad | null)[];

  beforeEach(() => {
    jest.useFakeTimers();
    pads = [];
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => pads });
  });
  afterEach(() => {
    jest.useRealTimers();
    Reflect.deleteProperty(navigator, "getGamepads");
  });
  const frame = () => act(() => void jest.advanceTimersByTime(20));

  it("holds the stick as the gamepad is held, and tells the machine only when that changes", () => {
    renderHook(() => useGamepadJoystick(true));
    pads = [null, gamepad({ axes: [0, -1] })];
    frame();
    frame();
    frame();
    expect(sent).toEqual([{ type: "joystickState", ...RELEASED, up: true }]);

    pads = [null, gamepad({ axes: [0, 0], pressed: [0] })];
    frame();
    expect(sent.at(-1)).toEqual({ type: "joystickState", ...RELEASED, fire: true });
  });

  // A pad lying on the desk reads "nothing held" sixty times a second.
  it("does not let go of what the on-screen stick holds while the gamepad is at rest", () => {
    renderHook(() => useGamepadJoystick(true));
    pads = [gamepad()];
    frame();

    act(() => holdJoystick({ left: true }));
    frame();
    frame();

    expect(useJoystickStore.getState().held.left).toBe(true);
  });

  it("reads nothing while the machine has no joystick, and stops when it is taken out", () => {
    const { rerender } = renderHook(({ active }) => useGamepadJoystick(active), { initialProps: { active: false } });
    pads = [gamepad({ axes: [1, 0] })];
    frame();
    expect(sent).toEqual([]);

    rerender({ active: true });
    frame();
    expect(sent).toHaveLength(1);

    rerender({ active: false });
    pads = [gamepad({ axes: [-1, 0] })];
    frame();
    expect(sent).toHaveLength(1);
  });

  it("does nothing in a browser with no gamepads", () => {
    Reflect.deleteProperty(navigator, "getGamepads");

    renderHook(() => useGamepadJoystick(true));

    expect(() => frame()).not.toThrow();
    expect(sent).toEqual([]);
  });
});
