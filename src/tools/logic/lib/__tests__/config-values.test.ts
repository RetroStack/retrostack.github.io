/**
 * What a config field's control lets through: the rules the Properties
 * panel's rows and the agent's tools share.
 */
import { constrainNumber, isPinName, nameProblemAt } from "@/tools/logic/lib/config-values";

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

/*
 * A device keys its pins and its bus lines by its signal names. Two entries
 * of one name are one pin, and an entry named as the device's own bus pin
 * takes that pin's place: both were let through, by a check on spelling alone.
 */
describe("nameProblemAt", () => {
  const names = ["D0", "D1", "CLK", "D3"];

  it("has nothing against a name that is spelled as one, is in the list once and is not kept back", () => {
    for (let index = 0; index < names.length; index += 1) expect(nameProblemAt(names, index, { reserved: ["BUS"] })).toBeNull();
    expect(nameProblemAt(names, 2, undefined)).toBeNull();
  });

  it("names the entry that is not a name", () => {
    expect(nameProblemAt(["D0", "0A"], 1, undefined)).toBe("not-a-name");
    expect(nameProblemAt(["D0", ""], 1, undefined)).toBe("not-a-name");
  });

  it("names the entry another entry has already, whichever of the two is asked about", () => {
    expect(nameProblemAt(["D0", "D0", "D2"], 1, undefined)).toBe("duplicate");
    expect(nameProblemAt(["D0", "D0", "D2"], 0, undefined)).toBe("duplicate");
    expect(nameProblemAt(["D0", "D0", "D2"], 2, undefined)).toBeNull();
  });

  it("tells two names apart by case, as the pins are", () => {
    expect(nameProblemAt(["clk", "CLK"], 1, undefined)).toBeNull();
  });

  it("names the entry the device keeps for a pin of its own", () => {
    expect(nameProblemAt(["D0", "BUS"], 1, { reserved: ["BUS"] })).toBe("reserved");
    expect(nameProblemAt(["D0", "BUS"], 1, { reserved: [] })).toBeNull();
    expect(nameProblemAt(["D0", "BUS"], 1, undefined)).toBeNull();
  });
});
