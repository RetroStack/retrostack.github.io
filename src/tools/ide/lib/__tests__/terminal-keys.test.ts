/**
 * What a key typed at the terminal sends down the serial line: one table for
 * the Terminal panel's keys and for the text an agent types there.
 */
import { terminalKeyBytes, terminalTextBytes } from "@/tools/ide/lib/terminal-keys";

describe("terminalKeyBytes", () => {
  it("sends a character as its own byte", () => {
    expect(terminalKeyBytes("A")).toEqual([0x41]);
    expect(terminalKeyBytes(" ")).toEqual([0x20]);
  });

  it("sends the keys a terminal has: Enter is a carriage return, Delete is DEL", () => {
    expect(terminalKeyBytes("Enter")).toEqual([0x0d]);
    expect(terminalKeyBytes("Backspace")).toEqual([0x08]);
    expect(terminalKeyBytes("Escape")).toEqual([0x1b]);
    expect(terminalKeyBytes("Delete")).toEqual([0x7f]);
  });

  it("sends an arrow as the VT52's two bytes", () => {
    expect([terminalKeyBytes("ArrowUp"), terminalKeyBytes("ArrowDown"), terminalKeyBytes("ArrowRight"), terminalKeyBytes("ArrowLeft")]).toEqual([[0x1b, 0x41], [0x1b, 0x42], [0x1b, 0x43], [0x1b, 0x44]]);
  });

  it("sends a letter held with Ctrl as its control code", () => {
    expect(terminalKeyBytes("c", { ctrl: true })).toEqual([0x03]);
    expect(terminalKeyBytes("i", { ctrl: true })).toEqual([0x09]);
  });

  it("sends nothing for a key the terminal has no byte for", () => {
    expect(terminalKeyBytes("F1")).toBeNull();
    expect(terminalKeyBytes("Shift")).toBeNull();
    // The browser's own: a letter held with the command key, and Ctrl with anything but a letter.
    expect(terminalKeyBytes("v", { meta: true })).toBeNull();
    expect(terminalKeyBytes("1", { ctrl: true })).toBeNull();
  });
});

describe("terminalTextBytes", () => {
  it("types a text key by key, a line end as Enter", () => {
    expect(terminalTextBytes("HI\n")).toEqual({ bytes: [0x48, 0x49, 0x0d], typed: 3, skipped: [] });
  });

  it("leaves out a character the line's eight bits cannot carry, and says which", () => {
    expect(terminalTextBytes("A€B€")).toEqual({ bytes: [0x41, 0x42], typed: 2, skipped: ["€"] });
  });
});
