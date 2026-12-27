/**
 * Keyboard mappings from browser key events to machine-specific key codes.
 * Maps physical keyboard keys to the emulated machine's input.
 */

/**
 * TRS-80 Model 1 keyboard matrix (8 rows × 8 columns).
 * Address: 0x3800–0x3BFF, each row at address bit = row number.
 */
export const TRS80_KEY_MAP: Record<string, { row: number; bit: number }> = {
  "@": { row: 0, bit: 0 }, "a": { row: 0, bit: 1 }, "b": { row: 0, bit: 2 },
  "c": { row: 0, bit: 3 }, "d": { row: 0, bit: 4 }, "e": { row: 0, bit: 5 },
  "f": { row: 0, bit: 6 }, "g": { row: 0, bit: 7 },
  "h": { row: 1, bit: 0 }, "i": { row: 1, bit: 1 }, "j": { row: 1, bit: 2 },
  "k": { row: 1, bit: 3 }, "l": { row: 1, bit: 4 }, "m": { row: 1, bit: 5 },
  "n": { row: 1, bit: 6 }, "o": { row: 1, bit: 7 },
  "p": { row: 2, bit: 0 }, "q": { row: 2, bit: 1 }, "r": { row: 2, bit: 2 },
  "s": { row: 2, bit: 3 }, "t": { row: 2, bit: 4 }, "u": { row: 2, bit: 5 },
  "v": { row: 2, bit: 6 }, "w": { row: 2, bit: 7 },
  "x": { row: 3, bit: 0 }, "y": { row: 3, bit: 1 }, "z": { row: 3, bit: 2 },
  "0": { row: 4, bit: 0 }, "1": { row: 4, bit: 1 }, "2": { row: 4, bit: 2 },
  "3": { row: 4, bit: 3 }, "4": { row: 4, bit: 4 }, "5": { row: 4, bit: 5 },
  "6": { row: 4, bit: 6 }, "7": { row: 4, bit: 7 },
  "8": { row: 5, bit: 0 }, "9": { row: 5, bit: 1 }, ":": { row: 5, bit: 2 },
  ";": { row: 5, bit: 3 }, ",": { row: 5, bit: 4 }, "-": { row: 5, bit: 5 },
  ".": { row: 5, bit: 6 }, "/": { row: 5, bit: 7 },
  "Enter": { row: 6, bit: 0 }, " ": { row: 6, bit: 7 },
  "Backspace": { row: 6, bit: 1 }, "Escape": { row: 6, bit: 2 },
  "ArrowUp": { row: 6, bit: 3 }, "ArrowDown": { row: 6, bit: 4 },
  "ArrowLeft": { row: 6, bit: 5 }, "ArrowRight": { row: 6, bit: 6 },
  "Shift": { row: 7, bit: 0 },
};

/**
 * TRS-80 shifted symbol mapping.
 * When the browser reports a shifted character (e.g. `"` from Shift+2),
 * map it back to the base key so both Shift and the base key are pressed.
 * Layout matches the real TRS-80 Model 1 keyboard overlay.
 */
export const TRS80_SHIFT_MAP: Record<string, string> = {
  "!": "1",   '"': "2",   "#": "3",   "$": "4",
  "%": "5",   "&": "6",   "'": "7",   "(": "8",
  ")": "9",   "*": ":",   "+": ";",   "<": ",",
  "=": "-",   ">": ".",   "?": "/",
};

/**
 * Apple I / terminal — just send ASCII key codes via PIA.
 * The Apple I expects ASCII with bit 7 set.
 */
export function asciiToApple1(key: string): number | null {
  if (key.length === 1) {
    const code = key.toUpperCase().charCodeAt(0);
    if (code >= 0x20 && code <= 0x5f) {
      return code | 0x80; // Set bit 7
    }
  }
  if (key === "Enter") return 0x8d;
  if (key === "Backspace") return 0xdf; // Rubout
  return null;
}

/**
 * Serial terminal — send ASCII codes directly.
 */
export function asciiToSerial(key: string): number | null {
  if (key.length === 1) {
    return key.charCodeAt(0);
  }
  if (key === "Enter") return 0x0d;
  if (key === "Backspace") return 0x08;
  if (key === "Escape") return 0x1b;
  if (key === "Tab") return 0x09;
  return null;
}

/**
 * Hex keypad mapping for trainer boards (MPF-1, SDK-85, KIM-1, ET-3400).
 * Maps keyboard keys 0-9, a-f to hex values 0x0-0xF.
 */
export function keyToHex(key: string): number | null {
  // One character, or it is a key's name. The name was compared with "a" and
  // "f" as text, and "Enter" sorts between them: it was E, Backspace was B,
  // and Control, held for a shortcut, typed a C.
  if (key.length !== 1) return null;
  const digit = parseInt(key, 16);
  return Number.isNaN(digit) ? null : digit;
}

/**
 * C64 keyboard matrix (8×8 via CIA 1).
 * Simplified mapping — maps common keys to C64 matrix positions.
 */
export const C64_KEY_MAP: Record<string, { row: number; col: number }> = {
  "Backspace": { row: 0, col: 0 },  // DEL
  "Enter": { row: 0, col: 1 },      // RETURN
  "ArrowRight": { row: 0, col: 2 }, // CRSR RIGHT
  "ArrowDown": { row: 0, col: 7 },  // CRSR DOWN
  " ": { row: 7, col: 4 },          // SPACE
  "a": { row: 1, col: 2 }, "b": { row: 3, col: 4 }, "c": { row: 2, col: 4 },
  "d": { row: 2, col: 2 }, "e": { row: 1, col: 6 }, "f": { row: 2, col: 5 },
  "g": { row: 3, col: 2 }, "h": { row: 3, col: 5 }, "i": { row: 4, col: 1 },
  "j": { row: 4, col: 2 }, "k": { row: 4, col: 5 }, "l": { row: 5, col: 2 },
  "m": { row: 4, col: 4 }, "n": { row: 4, col: 7 }, "o": { row: 4, col: 6 },
  "p": { row: 5, col: 1 }, "q": { row: 7, col: 6 }, "r": { row: 2, col: 1 },
  "s": { row: 1, col: 5 }, "t": { row: 2, col: 6 }, "u": { row: 3, col: 6 },
  "v": { row: 3, col: 7 }, "w": { row: 1, col: 1 }, "x": { row: 2, col: 7 },
  "y": { row: 3, col: 1 }, "z": { row: 1, col: 4 },
  "0": { row: 4, col: 3 }, "1": { row: 7, col: 0 }, "2": { row: 7, col: 3 },
  "3": { row: 1, col: 0 }, "4": { row: 1, col: 3 }, "5": { row: 2, col: 0 },
  "6": { row: 2, col: 3 }, "7": { row: 3, col: 0 }, "8": { row: 3, col: 3 },
  "9": { row: 4, col: 0 },
  "+": { row: 5, col: 0 }, "-": { row: 5, col: 3 },
  "*": { row: 6, col: 1 }, "/": { row: 6, col: 7 },
  ",": { row: 5, col: 7 }, ".": { row: 5, col: 4 },
  ":": { row: 5, col: 5 }, ";": { row: 6, col: 2 },
  "=": { row: 6, col: 5 },
  "Shift": { row: 1, col: 7 },  // Left SHIFT
};
