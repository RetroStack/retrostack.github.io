/**
 * Which of the host's keys a trainer's keypad takes: the sixteen digits.
 *
 * The check compared the key's whole name with "a" and "f" as text, and a
 * name that begins with one of those letters sorts between them. So Enter
 * and Escape were E, Backspace B, Delete D, Control and CapsLock C, and Alt
 * and the four arrows A: holding Ctrl for a shortcut typed a C on the
 * machine, and an agent's line end typed an E.
 */
import { createKeyboardHandler } from "@/tools/ide/lib/keyboard-handler";
import { keyToHex } from "@/tools/ide/lib/keyboard-maps";
import { typeCharacter } from "@/tools/ide/lib/type-keys";

const NOT_DIGITS = ["Enter", "Escape", "End", "Backspace", "Delete", "Dead", "Control", "CapsLock", "Clear", "Alt", "AltGraph", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "F1", "Shift", "Tab", " ", "g", "G", "", "10", "ab"];

describe("keyToHex", () => {
  it("reads the sixteen digits, in either case", () => {
    expect([..."0123456789abcdef"].map(keyToHex)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect([..."ABCDEF"].map(keyToHex)).toEqual([10, 11, 12, 13, 14, 15]);
  });

  it.each(NOT_DIGITS)("reads no digit in %j", (key) => {
    expect(keyToHex(key)).toBeNull();
  });
});

describe("a trainer's keypad", () => {
  const keypad = () => createKeyboardHandler({ type: "hex-keypad", componentId: "keypad" });
  const press = (key: string) => {
    const sent: { type: string; code: number }[] = [];
    const worker = { send: (msg: { type: string; code: number }) => sent.push({ type: msg.type, code: msg.code }) };
    const handler = keypad();
    const event = { key, preventDefault() {} } as KeyboardEvent;
    return { down: handler.handleKeyDown(event, worker), up: handler.handleKeyUp(event, worker), sent };
  };

  it("takes a digit's key, down and up", () => {
    expect(press("e")).toEqual({ down: true, up: true, sent: [{ type: "keyDown", code: 14 }, { type: "keyUp", code: 14 }] });
  });

  it.each(["Enter", "Escape", "Backspace", "Delete", "Control", "Alt", "ArrowLeft", "CapsLock"])("leaves %s alone: it is no digit, and the machine is sent nothing", (key) => {
    expect(press(key)).toEqual({ down: false, up: false, sent: [] });
  });

  it("passes over a line's end in typed text, where it typed an E", async () => {
    const sent: number[] = [];
    const worker = { send: (msg: { type: string; code: number }) => void (msg.type === "keyDown" && sent.push(msg.code)) };
    const handler = keypad();
    const typed: boolean[] = [];

    for (const char of "1\n2") typed.push(await typeCharacter(handler, worker, char, () => Promise.resolve()));

    expect(typed).toEqual([true, false, true]);
    expect(sent).toEqual([1, 2]);
  });
});
