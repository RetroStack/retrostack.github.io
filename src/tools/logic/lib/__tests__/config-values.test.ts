/**
 * What a config field's control lets through: the rules the Properties
 * panel's rows and the agent's tools share.
 */
import { constrainNumber, isPinName, nameProblemAt, REF_RULE, isValidRef, normalizeRef, numberRule } from "@/tools/logic/lib/config-values";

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

/*
 * The rules a property field holds a value to, in words. Two components each
 * had their own copy of the reference pattern and neither had a sentence for
 * it; a number field's range was in its metadata and nowhere a reader saw.
 */
describe("a reference designator", () => {
  it("is one to three letters then a number, in either case", () => {
    for (const ref of ["U1", "IC2", "LED12", "a0", "ic10"]) expect(isValidRef(ref)).toBe(true);
    for (const ref of ["U", "1U", "GATE1", "U1A", "U 1", "", 7, undefined]) expect(isValidRef(ref)).toBe(false);
  });

  it("is stored in capitals, without the spaces around it", () => {
    expect(normalizeRef(" ic2 ")).toBe("IC2");
  });

  it("has its rule in one sentence", () => {
    expect(REF_RULE).toBe("A reference is 1-3 letters then a number, such as U1 or IC2.");
  });
});

describe("numberRule", () => {
  it("says the kind of number and the range the field holds it to", () => {
    expect(numberRule({ min: 1, max: 8 }, true)).toBe("a whole number from 1 to 8");
    expect(numberRule({ min: 0 }, false)).toBe("a number of 0 or more");
    expect(numberRule({ max: 100 }, false)).toBe("a number of 100 or less");
  });

  it("says only the kind where there is no range", () => {
    expect(numberRule(undefined, true)).toBe("a whole number");
    expect(numberRule({}, false)).toBe("a number");
  });
});
