/**
 * What a config field's control lets through: the rules the Properties
 * panel's rows and the agent's tools share.
 */
import { constrainNumber, isPinName } from "@/tools/logic/lib/config-values";

describe("isPinName", () => {
  it("takes a letter or an underscore, then letters, digits and underscores", () => {
    for (const name of ["A", "D0", "_EN", "CLK_IN", "q7"]) expect(isPinName(name)).toBe(true);
  });

  it("refuses an empty name, a leading digit, a space and punctuation", () => {
    for (const name of ["", "   ", "0A", "A B", "A-B", "A.B", "~OE"]) expect(isPinName(name)).toBe(false);
  });
});

describe("constrainNumber", () => {
  it("brings a number into its field's range", () => {
    expect(constrainNumber(50, { min: 2, max: 8 }, true)).toBe(8);
    expect(constrainNumber(1, { min: 2, max: 8 }, true)).toBe(2);
    expect(constrainNumber(5, { min: 2, max: 8 }, true)).toBe(5);
  });

  it("holds only the end the field has", () => {
    expect(constrainNumber(-3, { min: 0 }, false)).toBe(0);
    expect(constrainNumber(1e6, { min: 0 }, false)).toBe(1e6);
    expect(constrainNumber(12, { max: 10 }, false)).toBe(10);
    expect(constrainNumber(12, undefined, false)).toBe(12);
  });

  it("rounds for an integer field and not for a number field", () => {
    expect(constrainNumber(2.6, { min: 1, max: 8 }, true)).toBe(3);
    expect(constrainNumber(2.6, { min: 1, max: 8 }, false)).toBe(2.6);
  });
});
