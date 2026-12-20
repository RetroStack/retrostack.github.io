/**
 * A keypad as the trainers have it: keys at the crossings of scan rows and
 * sense lines, each pulling its sense line low while its row is selected.
 *
 * The wiring is the board's and comes from the machine's config. The chip the
 * keypad hangs off says which rows its scan lines select at the moment.
 */

/** A key that is not in the matrix but on a line of the CPU's own. */
export type KeyLine = "reset" | "nmi";

export interface KeypadWiring {
  /** Key code, as the keypad sends it → the row that selects the key and the sense bit it pulls low. */
  keys: Record<string, [row: number, bit: number]>;
  /** Keys on a CPU line instead: RS and ST on the KIM-1. */
  lines?: Record<string, KeyLine>;
  /** Keys that hold a sense bit low whatever is scanned: USER KEY on the MPF-1. */
  direct?: Record<string, number>;
  /** What the sense lines read with nothing pressed. Every line is pulled up unless this says otherwise. */
  idle?: number;
}

export class Keypad {
  private readonly keys = new Map<number, [number, number]>();
  private readonly lines = new Map<number, KeyLine>();
  private readonly direct = new Map<number, number>();
  private readonly idle: number;
  private readonly down = new Set<number>();

  constructor(wiring: KeypadWiring) {
    for (const [code, at] of Object.entries(wiring.keys)) this.keys.set(Number(code), at);
    for (const [code, line] of Object.entries(wiring.lines ?? {})) this.lines.set(Number(code), line);
    for (const [code, bit] of Object.entries(wiring.direct ?? {})) this.direct.set(Number(code), bit);
    this.idle = (wiring.idle ?? 0xff) & 0xff;
  }

  /** Presses a key. A key on a CPU line is not held: its line is the answer, for the machine to act on. */
  keyDown(code: number): KeyLine | undefined {
    const line = this.lines.get(code);
    if (line) return line;
    this.down.add(code);
    return undefined;
  }

  keyUp(code: number): void {
    this.down.delete(code);
  }

  reset(): void {
    this.down.clear();
  }

  /** The sense lines, given which rows are selected. */
  sense(selected: (row: number) => boolean): number {
    let lines = this.idle;
    for (const code of this.down) {
      const bit = this.direct.get(code);
      if (bit !== undefined) {
        lines &= ~(1 << bit);
        continue;
      }
      const at = this.keys.get(code);
      if (at && selected(at[0])) lines &= ~(1 << at[1]);
    }
    return lines & 0xff;
  }
}

/** The keypad a component's config wires to it, if it wires one. */
export function keypadFrom(config: Record<string, unknown>): Keypad | undefined {
  return config.keypad ? new Keypad(config.keypad as KeypadWiring) : undefined;
}
