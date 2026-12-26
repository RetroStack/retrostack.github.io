/**
 * Typing on the machine from a phone or a tablet.
 *
 * The machine's keys were the keys pressed on a keyboard, heard by the
 * window. A touch screen has none until something that takes typing is
 * focused, and nothing on the emulator's screen does: a TRS-80's READY
 * prompt, an Apple I's backslash or a C64's cursor could not be answered.
 * The emulator's controls offer a keyboard there. What the on-screen
 * keyboard sends is read from the field it types into, since its keys do not
 * say which they are, and is typed on the machine.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen } from "@testing-library/react";
import EmulatorControls from "@/tools/ide/components/ui/EmulatorControls";
import { createKeyboardHandler } from "@/tools/ide/lib/keyboard-handler";
import { createTypist, TYPING_HOLD_MS } from "@/tools/ide/lib/type-keys";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

/** A screen that is touched, or one with a mouse. */
function pointer(coarse: boolean) {
  (window.matchMedia as jest.Mock).mockImplementation((query: string) => ({
    matches: coarse && query === "(pointer: coarse)",
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

/** What the worker was told, as the machine's keys going down and up. */
let sent: string[];
/** What the controls asked to have typed. */
let asked: string[];

/** A TRS-80 the page lets its controls type on. */
function machineThatTakesTyping() {
  const typist = createTypist(createKeyboardHandler({ type: "keyboard-matrix", componentId: "keyboard" }), {
    send: (msg) => sent.push(`${msg.type === "keyDown" ? "down" : "up"} ${msg.key}`),
  });
  useActionsStore.setState({
    onTypeText: (text) => {
      asked.push(text);
      typist.type(text);
    },
  });
}

const field = () => screen.getByRole("textbox", { name: "Type on the machine's keyboard" }) as HTMLTextAreaElement;
const keyboardButton = () => screen.getByRole("button", { name: "Keyboard" });
/** What an on-screen keyboard does: it changes what the field holds, and says only that. */
const fieldBecomes = (value: string, composing = false) => fireEvent.input(field(), { target: { value }, isComposing: composing });
const allTyped = () => act(() => jest.advanceTimersByTimeAsync(40 * TYPING_HOLD_MS));

beforeEach(() => {
  jest.useFakeTimers();
  sent = [];
  asked = [];
  pointer(true);
  act(() => useEmulatorStore.getState().setRunState("running"));
});

afterEach(() => {
  jest.useRealTimers();
  act(() => {
    useActionsStore.setState({ onTypeText: null });
    useEmulatorStore.getState().setRunState("stopped");
  });
  pointer(false);
});

describe("the emulator's Keyboard control", () => {
  it("is offered on a touch screen for a machine that takes typing, and brings up the keyboard", () => {
    machineThatTakesTyping();
    render(<EmulatorControls />);

    expect(keyboardButton()).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(keyboardButton());

    expect(field()).toHaveFocus();
    expect(keyboardButton()).toHaveAttribute("aria-pressed", "true");
  });

  it("types what the on-screen keyboard sends on the machine: A, then Enter", async () => {
    machineThatTakesTyping();
    render(<EmulatorControls />);
    fireEvent.click(keyboardButton());

    fieldBecomes(" A");
    fieldBecomes(" \n");
    await allTyped();

    expect(asked).toEqual(["A", "\n"]);
    expect(sent).toEqual(["down A", "up A", "down Enter", "up Enter"]);
  });

  it("types a Backspace when the keyboard rubs out: the field keeps a character for it to take", async () => {
    machineThatTakesTyping();
    render(<EmulatorControls />);
    fireEvent.click(keyboardButton());
    expect(field().value).toBe(" ");

    fieldBecomes("");
    await allTyped();

    expect(sent).toEqual(["down Backspace", "up Backspace"]);
    // Ready for the next one.
    expect(field().value).toBe(" ");
  });

  it("types a word that arrives whole, as a suggestion or a paste does, in order", async () => {
    machineThatTakesTyping();
    render(<EmulatorControls />);
    fireEvent.click(keyboardButton());

    fieldBecomes(" run");
    await allTyped();

    expect(sent.filter((line) => line.startsWith("down"))).toEqual(["down r", "down u", "down n"]);
  });

  it("types each letter once while a keyboard is composing a word, and what it changes its mind about is rubbed out", async () => {
    machineThatTakesTyping();
    render(<EmulatorControls />);
    fireEvent.click(keyboardButton());

    // The word grows in the field; the field is left alone until the keyboard is done with it.
    fireEvent.compositionStart(field());
    fieldBecomes(" r", true);
    fieldBecomes(" ru", true);
    fieldBecomes(" rum", true);
    fieldBecomes(" run", true);
    fireEvent.compositionEnd(field());
    await allTyped();

    expect(asked).toEqual(["r", "u", "m", "\bn"]);
    expect(field().value).toBe(" ");
  });

  it("puts the keyboard away when it is pressed again", () => {
    machineThatTakesTyping();
    render(<EmulatorControls />);
    fireEvent.click(keyboardButton());

    fireEvent.click(keyboardButton());

    expect(field()).not.toHaveFocus();
    expect(keyboardButton()).toHaveAttribute("aria-pressed", "false");
  });

  it("waits for the machine to run: a machine that is not running reads no keys", () => {
    machineThatTakesTyping();
    act(() => useEmulatorStore.getState().setRunState("stopped"));
    render(<EmulatorControls />);

    expect(keyboardButton()).toBeDisabled();
    expect(keyboardButton()).toHaveAttribute("title", "Start the machine to type on it");
  });

  it("is not offered where there is a keyboard to press, or for a machine that takes no typing", () => {
    machineThatTakesTyping();
    pointer(false);
    const withMouse = render(<EmulatorControls />);
    expect(screen.queryByRole("button", { name: "Keyboard" })).toBeNull();
    withMouse.unmount();

    pointer(true);
    act(() => useActionsStore.setState({ onTypeText: null }));
    render(<EmulatorControls />);
    expect(screen.queryByRole("button", { name: "Keyboard" })).toBeNull();
  });
});
