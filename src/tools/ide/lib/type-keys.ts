/**
 * Typing on the machine without a key being pressed on a real keyboard: an
 * agent's text, and what an on-screen keyboard sends. Each character is the
 * machine's own key pressed, held long enough for the machine to scan its
 * keyboard, and let go, through the handler that the keys of a real keyboard
 * go through.
 *
 * @module tools/ide/lib/type-keys
 */

import type { KeyboardHandler, WorkerSender } from "@/tools/ide/lib/keyboard-handler";

/** How long a typed key is held, and how long the keyboard is left alone after it: long enough for a machine to scan it. */
export const TYPING_HOLD_MS = 60;

/** Browser key names for the characters a typed text carries that are not keys themselves. */
const KEY_NAMES: Record<string, string> = { "\n": "Enter", "\r": "Enter", "\b": "Backspace", "\t": "Tab", "\x1b": "Escape" };

/**
 * Type one character: its key pressed, held, let go, and the keyboard left
 * alone for as long again. `hold` waits one such stretch. False where the
 * keyboard has no key for the character; nothing is pressed then.
 */
export async function typeCharacter(handler: KeyboardHandler, worker: WorkerSender, char: string, hold: () => Promise<void>): Promise<boolean> {
  // As the page forwards a key the user presses.
  const event = { key: KEY_NAMES[char] ?? char, preventDefault() {} } as KeyboardEvent;
  const pressed = handler.handleKeyDown(event, worker);
  await hold();
  handler.handleKeyUp(event, worker);
  await hold();
  return pressed;
}

/**
 * Types text on a machine as it arrives, a character at a time and in order.
 * An on-screen keyboard sends faster than a machine scans its keys, and may
 * send a word at once. `stop` types nothing more; a key that is down then is
 * still let go.
 */
export function createTypist(handler: KeyboardHandler, worker: WorkerSender, holdMs = TYPING_HOLD_MS): { type(text: string): void; stop(): void } {
  let last: Promise<unknown> = Promise.resolve();
  let stopped = false;
  const hold = () => new Promise<void>((resolve) => setTimeout(resolve, holdMs));
  return {
    type(text) {
      for (const char of text) {
        last = last.then(() => (stopped ? false : typeCharacter(handler, worker, char, hold)));
      }
    },
    stop() {
      stopped = true;
    },
  };
}
