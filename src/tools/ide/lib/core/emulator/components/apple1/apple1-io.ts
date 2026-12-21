import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * Apple I I/O — PIA 6821 with built-in video display.
 *
 * Memory map ($D010–$D013):
 *   $D010  Port A data / DDR A  — keyboard input
 *   $D011  Control Register A   — bit 7 = key available
 *   $D012  Port B data / DDR B  — display output (bit 7 = busy when read)
 *   $D013  Control Register B
 *
 * The Woz Monitor initialises the PIA on reset:
 *   STY $D012  (Y=$7F → DDRB, since CRB bit 2 = 0 after reset)
 *   STA $D011  (A=$A7 → CRA, sets bit 2 to switch $D010 to data register)
 *   STA $D013  (A=$A7 → CRB, sets bit 2 to switch $D012 to data register)
 *
 * Keyboard: external code calls keyDown(_row, asciiCode).  The code is
 * latched in IRA and CRA bit 7 is set (key-available).  Reading $D010
 * returns IRA and clears CRA bits 7-6.
 *
 * Display: writing to $D012 (data mode) sends the character (masked by
 * DDRB, which strips bit 7) to the internal 40×24 terminal buffer.
 * Reading $D012 returns (ORA & DDRB) | (IRA_B & ~DDRB); IRA_B bit 7
 * is held at 0 so the display always appears ready.
 */
export class Apple1IO implements BusComponent {
  readonly id: string;
  readonly type = "apple1-io";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  // --- Port A (keyboard) ---
  private oraA = 0;
  private ddraA = 0;
  private craA = 0;
  private iraA = 0;

  // --- Port B (display) ---
  private oraB = 0;
  private ddraB = 0;
  private craB = 0;
  private iraB = 0; // bit 7 = display busy; kept 0 (always ready)

  // --- Terminal display ---
  private cols: number;
  private rows: number;
  private buffer: Uint8Array;
  private cursorX = 0;
  private cursorY = 0;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    ({ start: this.start, size: this.size } = parseComponentRange(config, { size: 4 }));
    this.cols = (config.cols as number) ?? 40;
    this.rows = (config.rows as number) ?? 24;
    this.buffer = new Uint8Array(this.cols * this.rows);
    this.buffer.fill(0x20);
  }

  // ── BusComponent ────────────────────────────────────────────────

  /** What a read would give, with nothing changed by it: for a debugger looking at the register. */
  peek(address: number): number | undefined {
    return this.read(address, true);
  }

  read(address: number, quiet = false): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    switch (offset & 0x03) {
      case 0: // $D010 — Port A data / DDR A
        if (this.craA & 0x04) {
          // Data register — return input lines (keyboard data)
          if (!quiet) this.craA &= ~0xc0; // clear IRQ flags (key-available cleared)
          return (this.oraA & this.ddraA) | (this.iraA & ~this.ddraA);
        }
        return this.ddraA;

      case 1: // $D011 — Control Register A
        return this.craA;

      case 2: // $D012 — Port B data / DDR B
        if (this.craB & 0x04) {
          // Data register — bit 7 comes from iraB (display ready = 0)
          if (!quiet) this.craB &= ~0xc0;
          return (this.oraB & this.ddraB) | (this.iraB & ~this.ddraB);
        }
        return this.ddraB;

      case 3: // $D013 — Control Register B
        return this.craB;
    }
    return undefined;
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    switch (offset & 0x03) {
      case 0: // $D010 — Port A data / DDR A
        if (this.craA & 0x04) {
          this.oraA = value;
        } else {
          this.ddraA = value;
        }
        break;

      case 1: // $D011 — Control Register A
        this.craA = (this.craA & 0xc0) | (value & 0x3f);
        break;

      case 2: // $D012 — Port B data / DDR B
        if (this.craB & 0x04) {
          this.oraB = value;
          // Send character to display (masked by DDR — strips bit 7)
          const ch = value & this.ddraB;
          this.putChar(ch);
        } else {
          this.ddraB = value;
        }
        break;

      case 3: // $D013 — Control Register B
        this.craB = (this.craB & 0xc0) | (value & 0x3f);
        break;
    }
    return true;
  }

  reset(): void {
    this.oraA = this.oraB = 0;
    this.ddraA = this.ddraB = 0;
    this.craA = this.craB = 0;
    this.iraA = this.iraB = 0;
    this.buffer.fill(0x20);
    this.cursorX = 0;
    this.cursorY = 0;
  }

  getState(): Record<string, unknown> {
    return {
      portA: { ora: this.oraA, ddra: this.ddraA, cra: this.craA, ira: this.iraA },
      portB: { ora: this.oraB, ddra: this.ddraB, cra: this.craB, ira: this.iraB },
      cursorX: this.cursorX,
      cursorY: this.cursorY,
    };
  }

  // ── Keyboard interface (matches worker's cached keyboard shape) ─

  keyDown(_row: number, code: number): void {
    this.iraA = code & 0xff;
    this.craA |= 0x80; // set key-available flag (IRQA1)
  }

  keyUp(_row: number, _bit: number): void {
    // no-op — Apple I keyboard is latched; flag cleared on $D010 read
  }

  // ── Display ─────────────────────────────────────────────────────

  private putChar(ch: number): void {
    ch = ch & 0x7f; // strip bit 7

    if (ch === 0x0d || ch === 0x0a) {
      this.cursorX = 0;
      this.cursorY++;
      if (this.cursorY >= this.rows) {
        this.scroll();
        this.cursorY = this.rows - 1;
      }
    } else if (ch === 0x08 || ch === 0x5f) {
      // Backspace or rubout (_)
      if (this.cursorX > 0) {
        this.cursorX--;
        this.buffer[this.cursorY * this.cols + this.cursorX] = 0x20;
      }
    } else if (ch >= 0x20 && ch < 0x7f) {
      this.buffer[this.cursorY * this.cols + this.cursorX] = ch;
      this.cursorX++;
      if (this.cursorX >= this.cols) {
        this.cursorX = 0;
        this.cursorY++;
        if (this.cursorY >= this.rows) {
          this.scroll();
          this.cursorY = this.rows - 1;
        }
      }
    }
  }

  private scroll(): void {
    this.buffer.copyWithin(0, this.cols);
    this.buffer.fill(0x20, (this.rows - 1) * this.cols);
  }

  getDisplayBuffer(): Uint8Array {
    return this.buffer;
  }

  getCursor(): { x: number; y: number } {
    return { x: this.cursorX, y: this.cursorY };
  }
}
