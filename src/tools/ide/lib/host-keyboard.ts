/**
 * The host's keyboard as the Keyboard Map panel draws it: the typing keys of
 * a US layout, each with where it is (`KeyboardEvent.code`, which does not
 * change with Shift or with the layout in use) and what it types, plain and
 * with Shift (`KeyboardEvent.key`).
 */

export interface HostKey {
  /** Where the key is: `KeyboardEvent.code`. */
  code: string;
  /** What it types: `KeyboardEvent.key`. */
  key: string;
  /** What it types with Shift, where that is another character. */
  shifted?: string;
  /** What is written on the cap, where it is not `key`. */
  label?: string;
  /** How many caps wide it is. */
  width?: number;
}

const typing = (keys: string, shifted: string, codes: string[]): HostKey[] =>
  [...keys].map((key, i) => ({ code: codes[i], key, shifted: shifted[i] }));
const letters = (keys: string): HostKey[] => [...keys].map((key) => ({ code: `Key${key.toUpperCase()}`, key, label: key.toUpperCase() }));
const DIGITS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"];

export const HOST_KEY_ROWS: HostKey[][] = [
  [
    { code: "Escape", key: "Escape", label: "Esc", width: 1.5 },
    ...typing("`", "~", ["Backquote"]),
    ...typing("1234567890", "!@#$%^&*()", DIGITS),
    ...typing("-=", "_+", ["Minus", "Equal"]),
    { code: "Backspace", key: "Backspace", label: "Bksp", width: 1.5 },
  ],
  [
    { code: "Tab", key: "Tab", width: 1.5 },
    ...letters("qwertyuiop"),
    ...typing("[]\\", "{}|", ["BracketLeft", "BracketRight", "Backslash"]),
  ],
  [
    ...letters("asdfghjkl"),
    ...typing(";'", ":\"", ["Semicolon", "Quote"]),
    { code: "Enter", key: "Enter", width: 2 },
  ],
  [
    { code: "ShiftLeft", key: "Shift", width: 2 },
    ...letters("zxcvbnm"),
    ...typing(",./", "<>?", ["Comma", "Period", "Slash"]),
    { code: "ShiftRight", key: "Shift", width: 2 },
  ],
  [
    { code: "Space", key: " ", label: "Space", width: 6 },
    { code: "ArrowLeft", key: "ArrowLeft", label: "\u2190" },
    { code: "ArrowUp", key: "ArrowUp", label: "\u2191" },
    { code: "ArrowDown", key: "ArrowDown", label: "\u2193" },
    { code: "ArrowRight", key: "ArrowRight", label: "\u2192" },
  ],
];
