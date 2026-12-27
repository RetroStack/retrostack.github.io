/**
 * VT52 terminal emulator — pure logic, no UI dependencies.
 *
 * Processes a byte stream and maintains:
 *   - Character buffer (cols × rows)
 *   - Cursor position (x, y)
 *
 * Supported VT52 escape sequences:
 *   ESC A — Cursor up
 *   ESC B — Cursor down
 *   ESC C — Cursor right
 *   ESC D — Cursor left
 *   ESC H — Cursor home (0,0)
 *   ESC I — Reverse line feed (scroll down)
 *   ESC J — Erase to end of screen
 *   ESC K — Erase to end of line
 *   ESC Y row col — Direct cursor address (row/col + 0x20 offset)
 *   ESC Z — Identify (responds with ESC / K)
 *
 * Control characters:
 *   0x07 (BEL) — Bell (no-op in this implementation)
 *   0x08 (BS)  — Backspace (cursor left, no erase)
 *   0x09 (TAB) — Tab (advance to next 8-column boundary)
 *   0x0A (LF)  — Line feed (cursor down, scroll if at bottom)
 *   0x0D (CR)  — Carriage return (cursor to column 0)
 *   0x7F (DEL) — Delete (ignored)
 */

export class VT52 {
  readonly cols: number;
  readonly rows: number;
  readonly buffer: Uint8Array;
  cursorX = 0;
  cursorY = 0;

  /** Callback for identify response (ESC Z → sends ESC / K): the Terminal panel's store sends it where its keys go. */
  onOutput: ((byte: number) => void) | null = null;

  // Escape sequence parser state
  private escState: "none" | "esc" | "esc-y-row" | "esc-y-col" = "none";
  private escYRow = 0;

  constructor(cols = 80, rows = 24) {
    this.cols = cols;
    this.rows = rows;
    this.buffer = new Uint8Array(cols * rows).fill(0x20); // fill with spaces
  }

  /** Process a single byte */
  putByte(byte: number): void {
    switch (this.escState) {
      case "esc":
        this.handleEscSequence(byte);
        return;
      case "esc-y-row":
        this.escYRow = byte - 0x20;
        this.escState = "esc-y-col";
        return;
      case "esc-y-col":
        this.setCursor(byte - 0x20, this.escYRow);
        this.escState = "none";
        return;
    }

    // Normal character processing
    if (byte === 0x1b) {
      this.escState = "esc";
      return;
    }

    switch (byte) {
      case 0x07: // BEL
        break;
      case 0x08: // BS
        if (this.cursorX > 0) this.cursorX--;
        break;
      case 0x09: // TAB
        this.cursorX = Math.min(((this.cursorX >> 3) + 1) << 3, this.cols - 1);
        break;
      case 0x0a: // LF
        this.lineFeed();
        break;
      case 0x0d: // CR
        this.cursorX = 0;
        break;
      case 0x7f: // DEL
        break;
      default:
        if (byte >= 0x20 && byte < 0x7f) {
          this.putChar(byte);
        }
        break;
    }
  }

  /** Process multiple bytes */
  putBytes(bytes: number[] | Uint8Array): void {
    for (let i = 0; i < bytes.length; i++) {
      this.putByte(bytes[i]);
    }
  }

  /** Get character at position */
  charAt(x: number, y: number): number {
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return 0x20;
    return this.buffer[y * this.cols + x];
  }

  /** Get a row as a string */
  getRow(row: number): string {
    if (row < 0 || row >= this.rows) return "";
    const start = row * this.cols;
    let result = "";
    for (let i = 0; i < this.cols; i++) {
      result += String.fromCharCode(this.buffer[start + i]);
    }
    return result;
  }

  /** Get all rows as strings */
  getScreen(): string[] {
    const result: string[] = [];
    for (let r = 0; r < this.rows; r++) {
      result.push(this.getRow(r));
    }
    return result;
  }

  /** Clear entire screen and home cursor */
  clear(): void {
    this.buffer.fill(0x20);
    this.cursorX = 0;
    this.cursorY = 0;
  }

  /** Reset to initial state */
  reset(): void {
    this.clear();
    this.escState = "none";
  }

  // --- Private ---

  private putChar(ch: number): void {
    this.buffer[this.cursorY * this.cols + this.cursorX] = ch;
    this.cursorX++;
    if (this.cursorX >= this.cols) {
      this.cursorX = 0;
      this.lineFeed();
    }
  }

  private lineFeed(): void {
    this.cursorY++;
    if (this.cursorY >= this.rows) {
      this.scrollUp();
      this.cursorY = this.rows - 1;
    }
  }

  private scrollUp(): void {
    // Move all rows up by one
    this.buffer.copyWithin(0, this.cols);
    // Clear last row
    const lastRowStart = (this.rows - 1) * this.cols;
    this.buffer.fill(0x20, lastRowStart, lastRowStart + this.cols);
  }

  private scrollDown(): void {
    // Move all rows down by one
    this.buffer.copyWithin(this.cols, 0, (this.rows - 1) * this.cols);
    // Clear first row
    this.buffer.fill(0x20, 0, this.cols);
  }

  private setCursor(x: number, y: number): void {
    this.cursorX = Math.max(0, Math.min(x, this.cols - 1));
    this.cursorY = Math.max(0, Math.min(y, this.rows - 1));
  }

  private handleEscSequence(byte: number): void {
    this.escState = "none";

    switch (byte) {
      case 0x41: // A — Cursor up
        if (this.cursorY > 0) this.cursorY--;
        break;
      case 0x42: // B — Cursor down
        if (this.cursorY < this.rows - 1) this.cursorY++;
        break;
      case 0x43: // C — Cursor right
        if (this.cursorX < this.cols - 1) this.cursorX++;
        break;
      case 0x44: // D — Cursor left
        if (this.cursorX > 0) this.cursorX--;
        break;
      case 0x48: // H — Cursor home
        this.cursorX = 0;
        this.cursorY = 0;
        break;
      case 0x49: // I — Reverse line feed
        if (this.cursorY > 0) {
          this.cursorY--;
        } else {
          this.scrollDown();
        }
        break;
      case 0x4a: // J — Erase to end of screen
        this.eraseToEndOfScreen();
        break;
      case 0x4b: // K — Erase to end of line
        this.eraseToEndOfLine();
        break;
      case 0x59: // Y — Direct cursor address (2 more bytes follow)
        this.escState = "esc-y-row";
        break;
      case 0x5a: // Z — Identify
        // Respond with ESC / K (VT52 identifier)
        if (this.onOutput) {
          this.onOutput(0x1b);
          this.onOutput(0x2f); // '/'
          this.onOutput(0x4b); // 'K'
        }
        break;
      default:
        // Unknown escape — ignore
        break;
    }
  }

  private eraseToEndOfLine(): void {
    const start = this.cursorY * this.cols + this.cursorX;
    const end = this.cursorY * this.cols + this.cols;
    this.buffer.fill(0x20, start, end);
  }

  private eraseToEndOfScreen(): void {
    // Erase from cursor to end of current line
    this.eraseToEndOfLine();
    // Erase all lines below cursor
    const nextRow = (this.cursorY + 1) * this.cols;
    this.buffer.fill(0x20, nextRow, this.rows * this.cols);
  }
}
