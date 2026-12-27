/**
 * What a key typed at the terminal sends down the serial line.
 *
 * One table for the Terminal panel's keys and for the text an agent types
 * there. The arrows are the VT52's, which is the terminal the panel is.
 */

const NAMED_KEYS: Record<string, number[]> = {
  Enter: [0x0d],
  Backspace: [0x08],
  Escape: [0x1b],
  ArrowUp: [0x1b, 0x41],
  ArrowDown: [0x1b, 0x42],
  ArrowRight: [0x1b, 0x43],
  ArrowLeft: [0x1b, 0x44],
  Delete: [0x7f],
};

/** The bytes a key sends, by its `KeyboardEvent.key`; null for a key the terminal has no byte for. */
export function terminalKeyBytes(key: string, held: { ctrl?: boolean; meta?: boolean } = {}): number[] | null {
  if (key.length === 1 && !held.ctrl && !held.meta) return [key.charCodeAt(0)];
  if (Object.hasOwn(NAMED_KEYS, key)) return NAMED_KEYS[key]!;
  // A letter held with Ctrl is its control code: Ctrl+C is 3.
  if (held.ctrl && key.length === 1 && key >= "a" && key <= "z") return [key.charCodeAt(0) - 0x60];
  return null;
}

/**
 * A text typed at the terminal, key by key, with a line end as Enter. A
 * character past the line's eight bits is no key of the terminal's: it is
 * left out and named.
 */
export function terminalTextBytes(text: string): { bytes: number[]; typed: number; skipped: string[] } {
  const bytes: number[] = [];
  const skipped = new Set<string>();
  let typed = 0;
  for (const char of text) {
    const sent = char === "\n" ? terminalKeyBytes("Enter") : char.length === 1 && char.charCodeAt(0) <= 0xff ? terminalKeyBytes(char) : null;
    if (sent) {
      bytes.push(...sent);
      typed++;
    } else skipped.add(char);
  }
  return { bytes, typed, skipped: [...skipped] };
}
