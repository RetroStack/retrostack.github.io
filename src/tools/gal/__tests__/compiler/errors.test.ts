/**
 * The error table and its formatters.
 *
 * These are three small pure functions, but the thing they guard is not
 * small: every compiler error a user ever sees is built here, and two
 * behaviours have already been got wrong once. A message must not carry its
 * own "Line N:" prefix, because every renderer prints `error.line` itself and
 * doing both produced "Line 4: Line 1: type of GAL expected". And an unknown
 * code must still produce a message rather than `undefined`, because the
 * output panel renders whatever it is handed.
 */
import { ERROR_MESSAGES, createError, formatError, formatPinError } from "@/tools/gal/lib/compiler/errors";

describe("ERROR_MESSAGES", () => {
  it("covers every code the compiler documents, 1 through 50", () => {
    const missing: number[] = [];
    for (let code = 1; code <= 50; code++) {
      if (typeof ERROR_MESSAGES[code] !== "string") missing.push(code);
    }
    expect(missing).toEqual([]);
  });

  it("gives every message non-empty text", () => {
    const empty = Object.entries(ERROR_MESSAGES).filter(([, message]) => message.trim().length === 0);
    expect(empty).toEqual([]);
  });

  it("never carries a line prefix in the message", () => {
    // The defect this pins: a message beginning "Line N:" renders twice,
    // because formatError already prepends the line.
    const prefixed = Object.entries(ERROR_MESSAGES).filter(([, message]) => /^\s*Line\b/i.test(message));
    expect(prefixed).toEqual([]);
  });

  it("names all four supported devices in the missing-GAL-type message", () => {
    // Error 1 is the first thing a user sees when they paste the wrong thing,
    // so it has to list what is actually accepted.
    for (const device of ["GAL16V8", "GAL20V8", "GAL22V10", "GAL20RA10"]) {
      expect(ERROR_MESSAGES[1]).toContain(device);
    }
  });

  it("keeps the reserved-pin codes distinguishable per device and mode", () => {
    // 20/21 are Mode 2, 26/27 are Mode 3, 37/38 are the GAL20RA10 pins. The
    // chip config table refers to these by number, so they must not drift.
    expect(ERROR_MESSAGES[20]).toContain("GAL16V8");
    expect(ERROR_MESSAGES[21]).toContain("GAL20V8");
    expect(ERROR_MESSAGES[26]).toContain("GAL16V8");
    expect(ERROR_MESSAGES[27]).toContain("GAL20V8");
    expect(ERROR_MESSAGES[37]).toContain("GAL20RA10");
    expect(ERROR_MESSAGES[38]).toContain("GAL20RA10");
  });
});

describe("createError", () => {
  it("looks the message up from the code", () => {
    expect(createError(1, 4)).toEqual({
      code: 1,
      message: ERROR_MESSAGES[1],
      line: 4,
      column: 1,
      length: undefined,
    });
  });

  it("defaults the column to 1", () => {
    expect(createError(11, 7).column).toBe(1);
  });

  it("carries the column and length through when given", () => {
    expect(createError(11, 7, 12, 4)).toMatchObject({ line: 7, column: 12, length: 4 });
  });

  it("prefers a custom message over the table", () => {
    // The parser uses this to name the offending pin number.
    expect(createError(41, 3, 1, undefined, "Missing clock for pin 23").message).toBe(
      "Missing clock for pin 23",
    );
  });

  it("still produces a message for a code that is not in the table", () => {
    // Never render `undefined` into the output panel.
    expect(createError(999, 1).message).toBe("Unknown error (code 999)");
  });

  it("treats an empty custom message as a real override rather than falling back", () => {
    expect(createError(1, 1, 1, undefined, "").message).toBe("");
  });
});

describe("formatError", () => {
  it("prepends the line once", () => {
    expect(formatError(createError(1, 4))).toBe(`Error in line 4: ${ERROR_MESSAGES[1]}`);
  });

  it("does not double the prefix for any table message", () => {
    // Guards the pairing of the two rules above: no message starts with
    // "Line", so no formatted error can contain two line references.
    for (const code of Object.keys(ERROR_MESSAGES).map(Number)) {
      expect(formatError(createError(code, 9))).toMatch(/^Error in line 9: (?!Line)/);
    }
  });
});

describe("formatPinError", () => {
  it("reports the pin instead of the line", () => {
    expect(formatPinError(createError(15, 2), 23)).toBe(`Error, pin 23: ${ERROR_MESSAGES[15]}`);
  });

  it("does not mention a line at all", () => {
    expect(formatPinError(createError(15, 2), 23)).not.toContain("line");
  });
});
