import { VT52 } from "@/tools/ide/lib/core/terminal/vt52";

describe("VT52", () => {
  // ---------------------------------------------------------------------------
  // Basic character output
  // ---------------------------------------------------------------------------

  describe("character output", () => {
    it("writes printable characters at cursor position", () => {
      const t = new VT52(80, 24);
      t.putByte(0x48); // H
      t.putByte(0x49); // I
      expect(t.charAt(0, 0)).toBe(0x48);
      expect(t.charAt(1, 0)).toBe(0x49);
      expect(t.cursorX).toBe(2);
      expect(t.cursorY).toBe(0);
    });

    it("wraps to next line at end of row", () => {
      const t = new VT52(10, 5);
      for (let i = 0; i < 10; i++) {
        t.putByte(0x41 + i); // A-J
      }
      // After 10 chars on a 10-col terminal, cursor wraps to next line
      expect(t.cursorX).toBe(0);
      expect(t.cursorY).toBe(1);
    });

    it("scrolls when writing past last row", () => {
      const t = new VT52(10, 3);
      // Fill all 3 rows using CR+LF
      t.putByte(0x41); // A on row 0
      t.putByte(0x0d); t.putByte(0x0a); // CR+LF → row 1
      t.putByte(0x42); // B on row 1
      t.putByte(0x0d); t.putByte(0x0a); // CR+LF → row 2
      t.putByte(0x43); // C on row 2
      expect(t.cursorY).toBe(2);
      // Now LF should scroll
      t.putByte(0x0a);
      // Row 0 was "A", now row 0 should be "B" (scrolled up)
      expect(t.charAt(0, 0)).toBe(0x42); // B
      expect(t.charAt(0, 1)).toBe(0x43); // C
      expect(t.charAt(0, 2)).toBe(0x20); // empty (new row)
    });

    it("getRow returns correct string", () => {
      const t = new VT52(5, 2);
      t.putBytes([0x48, 0x45, 0x4c, 0x4c, 0x4f]); // HELLO
      expect(t.getRow(0)).toBe("HELLO");
    });

    it("getScreen returns all rows", () => {
      const t = new VT52(5, 2);
      t.putBytes([0x41, 0x42, 0x43]); // ABC on row 0
      t.putByte(0x0d); t.putByte(0x0a); // CR+LF
      t.putBytes([0x44, 0x45, 0x46]); // DEF on row 1
      const screen = t.getScreen();
      expect(screen).toHaveLength(2);
      expect(screen[0]).toBe("ABC  ");
      expect(screen[1]).toBe("DEF  ");
    });
  });

  // ---------------------------------------------------------------------------
  // Control characters
  // ---------------------------------------------------------------------------

  describe("control characters", () => {
    it("CR moves cursor to column 0", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x41, 0x42, 0x43]); // ABC
      t.putByte(0x0d); // CR
      expect(t.cursorX).toBe(0);
      expect(t.cursorY).toBe(0);
    });

    it("LF moves cursor down one row", () => {
      const t = new VT52(80, 24);
      t.putByte(0x0a); // LF
      expect(t.cursorY).toBe(1);
    });

    it("CR+LF combination", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x48, 0x49]); // HI
      t.putByte(0x0d); // CR
      t.putByte(0x0a); // LF
      expect(t.cursorX).toBe(0);
      expect(t.cursorY).toBe(1);
    });

    it("BS moves cursor left", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x41, 0x42, 0x43]); // ABC
      t.putByte(0x08); // BS
      expect(t.cursorX).toBe(2);
    });

    it("BS does not go past column 0", () => {
      const t = new VT52(80, 24);
      t.putByte(0x08);
      expect(t.cursorX).toBe(0);
    });

    it("TAB advances to next 8-column boundary", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x41, 0x42]); // AB (cursor at col 2)
      t.putByte(0x09); // TAB
      expect(t.cursorX).toBe(8);
    });

    it("TAB from column 8 goes to column 16", () => {
      const t = new VT52(80, 24);
      for (let i = 0; i < 8; i++) t.putByte(0x41);
      t.putByte(0x09);
      expect(t.cursorX).toBe(16);
    });

    it("BEL does not move cursor", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x41, 0x42]); // AB
      t.putByte(0x07); // BEL
      expect(t.cursorX).toBe(2);
      expect(t.cursorY).toBe(0);
    });

    it("DEL is ignored", () => {
      const t = new VT52(80, 24);
      t.putByte(0x41);
      t.putByte(0x7f);
      expect(t.cursorX).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // VT52 escape sequences
  // ---------------------------------------------------------------------------

  describe("escape sequences", () => {
    it("ESC A — cursor up", () => {
      const t = new VT52(80, 24);
      t.cursorY = 5;
      t.putBytes([0x1b, 0x41]); // ESC A
      expect(t.cursorY).toBe(4);
    });

    it("ESC A — does not go above row 0", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x1b, 0x41]);
      expect(t.cursorY).toBe(0);
    });

    it("ESC B — cursor down", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x1b, 0x42]);
      expect(t.cursorY).toBe(1);
    });

    it("ESC B — does not go past last row", () => {
      const t = new VT52(80, 24);
      t.cursorY = 23;
      t.putBytes([0x1b, 0x42]);
      expect(t.cursorY).toBe(23);
    });

    it("ESC C — cursor right", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x1b, 0x43]);
      expect(t.cursorX).toBe(1);
    });

    it("ESC C — does not go past last column", () => {
      const t = new VT52(80, 24);
      t.cursorX = 79;
      t.putBytes([0x1b, 0x43]);
      expect(t.cursorX).toBe(79);
    });

    it("ESC D — cursor left", () => {
      const t = new VT52(80, 24);
      t.cursorX = 5;
      t.putBytes([0x1b, 0x44]);
      expect(t.cursorX).toBe(4);
    });

    it("ESC H — cursor home", () => {
      const t = new VT52(80, 24);
      t.cursorX = 10;
      t.cursorY = 5;
      t.putBytes([0x1b, 0x48]);
      expect(t.cursorX).toBe(0);
      expect(t.cursorY).toBe(0);
    });

    it("ESC I — reverse line feed scrolls down at top", () => {
      const t = new VT52(10, 3);
      // Write "A" on row 0
      t.putByte(0x41);
      t.cursorX = 0;
      t.cursorY = 0;
      // ESC I at row 0 should scroll down
      t.putBytes([0x1b, 0x49]);
      expect(t.cursorY).toBe(0);
      // Row 0 should be blank (inserted), row 1 should have "A"
      expect(t.charAt(0, 0)).toBe(0x20);
      expect(t.charAt(0, 1)).toBe(0x41);
    });

    it("ESC I — moves cursor up when not at row 0", () => {
      const t = new VT52(80, 24);
      t.cursorY = 3;
      t.putBytes([0x1b, 0x49]);
      expect(t.cursorY).toBe(2);
    });

    it("ESC J — erase to end of screen", () => {
      const t = new VT52(5, 3);
      // Fill screen with X
      for (let i = 0; i < 15; i++) t.putByte(0x58);
      // Position cursor at (2, 1)
      t.cursorX = 2;
      t.cursorY = 1;
      t.putBytes([0x1b, 0x4a]); // ESC J
      // (2,1) onward should be cleared
      expect(t.charAt(1, 1)).toBe(0x58); // before cursor, unchanged
      expect(t.charAt(2, 1)).toBe(0x20); // at cursor, cleared
      expect(t.charAt(0, 2)).toBe(0x20); // next row, cleared
    });

    it("ESC K — erase to end of line", () => {
      const t = new VT52(10, 3);
      t.putBytes([0x48, 0x45, 0x4c, 0x4c, 0x4f]); // HELLO
      t.cursorX = 2;
      t.putBytes([0x1b, 0x4b]); // ESC K
      expect(t.getRow(0)).toBe("HE        ");
    });

    it("ESC Y row col — direct cursor positioning", () => {
      const t = new VT52(80, 24);
      // ESC Y <row+0x20> <col+0x20>
      // Move to row 5, col 10
      t.putBytes([0x1b, 0x59, 0x20 + 5, 0x20 + 10]);
      expect(t.cursorX).toBe(10);
      expect(t.cursorY).toBe(5);
    });

    it("ESC Y clamps to screen bounds", () => {
      const t = new VT52(80, 24);
      t.putBytes([0x1b, 0x59, 0x20 + 99, 0x20 + 99]);
      expect(t.cursorX).toBe(79);
      expect(t.cursorY).toBe(23);
    });

    it("ESC Z — identify responds with ESC / K", () => {
      const t = new VT52(80, 24);
      const output: number[] = [];
      t.onOutput = (b) => output.push(b);
      t.putBytes([0x1b, 0x5a]);
      expect(output).toEqual([0x1b, 0x2f, 0x4b]);
    });

    it("unknown escape sequence is ignored", () => {
      const t = new VT52(80, 24);
      t.cursorX = 5;
      t.putBytes([0x1b, 0x51]); // ESC Q (unknown)
      expect(t.cursorX).toBe(5); // unchanged
    });
  });

  // ---------------------------------------------------------------------------
  // Scrolling
  // ---------------------------------------------------------------------------

  describe("scrolling", () => {
    it("LF at bottom row scrolls content up", () => {
      const t = new VT52(5, 3);
      t.putByte(0x41); // A at (0,0)
      t.putByte(0x0d); t.putByte(0x0a); // CR+LF → row 1
      t.putByte(0x42); // B at (0,1)
      t.putByte(0x0d); t.putByte(0x0a); // CR+LF → row 2
      t.putByte(0x43); // C at (0,2)
      t.putByte(0x0a); // LF → scroll

      expect(t.cursorY).toBe(2);
      expect(t.charAt(0, 0)).toBe(0x42); // B scrolled to row 0
      expect(t.charAt(0, 1)).toBe(0x43); // C scrolled to row 1
      expect(t.charAt(0, 2)).toBe(0x20); // new empty row 2
    });
  });

  // ---------------------------------------------------------------------------
  // Clear / Reset
  // ---------------------------------------------------------------------------

  describe("clear and reset", () => {
    it("clear fills screen with spaces and homes cursor", () => {
      const t = new VT52(5, 3);
      t.putBytes([0x41, 0x42, 0x43]);
      t.clear();
      expect(t.cursorX).toBe(0);
      expect(t.cursorY).toBe(0);
      expect(t.getRow(0)).toBe("     ");
    });

    it("reset clears and resets escape state", () => {
      const t = new VT52(80, 24);
      t.putByte(0x1b); // start ESC sequence
      t.reset();
      // Should not be in ESC state — next byte is a normal character
      t.putByte(0x41); // A
      expect(t.charAt(0, 0)).toBe(0x41);
    });
  });
});
