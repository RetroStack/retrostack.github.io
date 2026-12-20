import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { Keypad, keypadFrom, type KeyLine } from "./keypad";

/**
 * A keypad read straight off the bus, with no port chip in between: buffers
 * that the address lines enable put the keys on the data bus.
 *
 * A read anywhere in the range returns the sense lines, with a row selected
 * for each of the low address lines that is 0. The Heathkit ET-3400 reads its
 * keys this way at $C0xx: $C006, $C005 and $C003 are one column each.
 */
export class AddressKeypad implements BusComponent {
  readonly id: string;
  readonly type = "address-keypad";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;
  private readonly keypad: Keypad;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 256 });
    this.start = range.start;
    this.size = range.size;
    this.keypad = keypadFrom(config) ?? new Keypad({ keys: {} });
  }

  read(address: number): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;
    return this.keypad.sense((row) => !(offset & (1 << row)));
  }

  write(): boolean {
    return false; // the buffers only drive the bus
  }

  reset(): void {
    this.keypad.reset();
  }

  getState(): Record<string, unknown> {
    return {};
  }

  keyDown(_row: number, code: number): KeyLine | undefined {
    return this.keypad.keyDown(code);
  }

  keyUp(_row: number, code: number): void {
    this.keypad.keyUp(code);
  }
}
