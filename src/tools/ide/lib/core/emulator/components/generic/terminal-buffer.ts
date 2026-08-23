/**
 * Shared terminal buffer with cursor management, scrolling, and character handling.
 * Used by TerminalDisplay and SerialTerminal to avoid code duplication.
 */
export class TerminalBuffer {
  readonly cols: number;
  readonly rows: number;
  readonly data: Uint8Array;
  cursorX = 0;
  cursorY = 0;
  dirty = true;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.data = new Uint8Array(cols * rows);
    this.data.fill(0x20); // spaces
  }

  clear(): void {
    this.data.fill(0x20);
    this.cursorX = 0;
    this.cursorY = 0;
    this.dirty = true;
  }

  /** Write a character to the terminal at the current cursor position */
  putChar(ch: number): void {
    if (ch === 0x0d) {
      // Carriage return: back to column 0, same line. Treating it as a full newline made
      // every CR/LF pair — which is what SWTBUG and every other serial monitor sends —
      // advance two lines, so the whole screen came out double-spaced and scrolled twice
      // as fast as it should.
      this.cursorX = 0;
    } else if (ch === 0x0a) {
      // Line feed: down one line, column unchanged.
      this.newLine();
    } else if (ch === 0x08 || ch === 0x7f) {
      // Backspace / DEL. At column 0 this used to do nothing at all; a real terminal backs
      // up onto the end of the previous line, which is what a monitor's line editor needs
      // once the user has typed past the right margin.
      if (this.cursorX > 0) {
        this.cursorX--;
      } else if (this.cursorY > 0) {
        this.cursorY--;
        this.cursorX = this.cols - 1;
      } else {
        this.dirty = true;
        return;
      }
      this.data[this.cursorY * this.cols + this.cursorX] = 0x20;
    } else if (ch >= 0x20 && ch < 0x7f) {
      // Printable character
      this.data[this.cursorY * this.cols + this.cursorX] = ch;
      this.cursorX++;
      if (this.cursorX >= this.cols) {
        this.cursorX = 0;
        this.newLine();
      }
    }
    this.dirty = true;
  }

  /** Advance one line, scrolling when there is nowhere left to go. */
  private newLine(): void {
    this.cursorY++;
    if (this.cursorY >= this.rows) {
      this.scroll();
      this.cursorY = this.rows - 1;
    }
  }

  private scroll(): void {
    // Move all rows up by one
    this.data.copyWithin(0, this.cols);
    // Clear the last row
    this.data.fill(0x20, (this.rows - 1) * this.cols);
  }
}
