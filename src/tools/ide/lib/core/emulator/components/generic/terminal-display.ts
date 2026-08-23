import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { TerminalBuffer } from "./terminal-buffer";

/**
 * Scrolling terminal display.
 * Used by: Apple I, SWTPC 6800, Generic 8085 SBC
 */
export class TerminalDisplay implements BusComponent {
  readonly id: string;
  readonly type = "terminal-display";
  readonly category = "other" as const;
  private tb: TerminalBuffer;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const cols = (config.cols as number) ?? 40;
    const rows = (config.rows as number) ?? 24;
    this.tb = new TerminalBuffer(cols, rows);
  }

  get cols(): number { return this.tb.cols; }
  get rows(): number { return this.tb.rows; }

  reset(): void {
    this.tb.clear();
  }

  getState(): Record<string, unknown> {
    return {
      cols: this.tb.cols,
      rows: this.tb.rows,
      cursorX: this.tb.cursorX,
      cursorY: this.tb.cursorY,
    };
  }

  /** Write a character to the terminal */
  putChar(ch: number): void {
    this.tb.putChar(ch);
  }

  getDisplayBuffer(): Uint8Array {
    this.tb.dirty = false;
    return this.tb.data;
  }

  getCursor(): { x: number; y: number } {
    return { x: this.tb.cursorX, y: this.tb.cursorY };
  }

  isDirty(): boolean {
    return this.tb.dirty;
  }
}
