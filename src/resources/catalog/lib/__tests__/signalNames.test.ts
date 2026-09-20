/**
 * The signal fold, in both directions.
 *
 * Every case here is a real pair drawn from comparing the catalogue's 423
 * pinouts against the datasheet corpus. The folds are pairs the corpus and the
 * catalogue print differently for the same pin; the conflicts are pairs that
 * look foldable and are not. The second list is the important one: a missed
 * fold costs a row in the review report, a false fold stamps a wrong pinout as
 * corroborated.
 */
import {
  canonicalSignal,
  pinoutsAgree,
  signalsAgree,
  type SignalContext,
} from "@/resources/catalog/lib/signalNames";

function agrees(a: string, b: string, context: SignalContext): boolean {
  return signalsAgree(canonicalSignal(a, context), canonicalSignal(b, context));
}

describe("canonicalSignal", () => {
  it("pulls the bus index out wherever the digits sit", () => {
    expect(canonicalSignal("A12", "bus")).toMatchObject({ role: "ADDR", index: 12 });
    expect(canonicalSignal("1Y", "gate")).toMatchObject({ role: "OUTPUT", index: 1 });
    expect(canonicalSignal("Y1", "gate")).toMatchObject({ role: "OUTPUT", index: 1 });
  });

  it("records an active-low marker, and silence as silence", () => {
    // OCR destroys overbars, so an unmarked name is a name whose polarity was
    // lost - never a claim that the pin is active high.
    expect(canonicalSignal("/CE", "bus").activeLow).toBe(true);
    expect(canonicalSignal("CE#", "bus").activeLow).toBe(true);
    expect(canonicalSignal("Q1_bar", "gate").activeLow).toBe(true);
    expect(canonicalSignal("CE", "bus").activeLow).toBeNull();
  });

  it("numbers duplicate rails without making them different pins", () => {
    expect(agrees("VCC", "VCC1", "bus")).toBe(true);
    expect(agrees("NC", "NC2", "gate")).toBe(true);
  });
});

describe("pin names that must fold", () => {
  const cases: Array<[string, string, SignalContext, string]> = [
    ["LE", "EN", "gate", "74LS373 p11 - latch enable, two spellings"],
    ["VCC", "+5V", "bus", "Z80 p11 - Mostek prints the rail, not the name"],
    ["1CLR", "1CLEAR", "gate", "74LS393 - National spells it out"],
    ["D0", "Q0", "bus", "2764 - the catalogue says D, every vendor sheet says Q"],
    ["D7", "I/O7", "bus", "2816 - an EEPROM's bus is bidirectional"],
    ["DQ3", "O3", "bus", "the same bus again, two more spellings"],
    ["/CE", "CE", "bus", "polarity the corpus lost, not a disagreement"],
    ["CLK", "PHI", "bus", "Z80 p6"],
    ["CLK", "CP", "gate", "Signetics prints CP"],
    ["VSS", "GND", "bus", "one ground, two conventions"],
    ["R/W", "WE", "bus", "a 6116's write strobe"],
    ["PRE", "SD", "gate", "74LS74A - set direct is preset"],
    ["1A", "A1", "gate", "74LS86 - gate 1's input A, whichever order it is printed"],
    ["3Y", "Y3", "gate", "and its output"],
  ];
  for (const [a, b, context, why] of cases) {
    it(`${a} = ${b} (${why})`, () => {
      expect(agrees(a, b, context)).toBe(true);
    });
  }
});

describe("pin names that must not fold", () => {
  const cases: Array<[string, string, SignalContext, string]> = [
    ["1Y", "2Y", "gate", "different gates on one package"],
    ["1Y2", "2Y1", "gate", "74LS240 - two digits, and order decides which pin"],
    ["D0", "Q0", "gate", "74LS373 interleaves D and Q on one package"],
    ["A0", "B0", "gate", "74LS245 - two buses that are both 'an input'"],
    ["DIN", "DOUT", "bus", "2102 - a 1-bit SRAM has both, as two pins"],
    ["NC", "2A", "gate", "74LS12 p3 - the catalogue says NC, the datasheet says 2A"],
    ["NC2", "A<B", "gate", "74LS85 p2 - a cascade input read as no-connect"],
    ["2B", "NC", "gate", "74LS20 p10 - the corpus has this one swapped"],
    ["/CE", "VPP", "bus", "2732 p20 - a real generational difference"],
    ["/OE/VPP", "VPP", "bus", "a dual-purpose pin is not either of its jobs"],
    ["C0", "CO", "gate", "74LS83A p13 - carry in and carry out, one glyph apart"],
    ["SH/LD", "SHIFT/LOAD", "gate", "unrecognised names agree only when spelled alike"],
  ];
  for (const [a, b, context, why] of cases) {
    it(`${a} != ${b} (${why})`, () => {
      expect(agrees(a, b, context)).toBe(false);
    });
  }
});

describe("pinoutsAgree", () => {
  const LS373 = ["OE", "Q0", "D0", "D1", "Q1", "Q2", "D2", "D3", "Q3", "GND", "LE", "Q4", "D4", "D5", "Q5", "Q6", "D6", "D7", "Q7", "VCC"];

  it("reports an identical pinout as exact", () => {
    expect(pinoutsAgree(LS373, LS373, "gate")).toBe("exact");
  });

  it("reports a respelled pinout as notation", () => {
    const respelled = LS373.map((n) => (n === "LE" ? "EN" : n === "VCC" ? "+5V" : n));
    expect(pinoutsAgree(LS373, respelled, "gate")).toBe("notation");
  });

  it("catches a transposed latch pinout that a stem fold would miss", () => {
    // Pins 2 and 3 swapped. Under a table that folds D onto Q this reads as a
    // clean match, which is how a wrong pinout gets stamped as corroborated.
    const transposed = [...LS373];
    [transposed[1], transposed[2]] = [transposed[2], transposed[1]];
    expect(pinoutsAgree(LS373, transposed, "gate")).toBe("conflict");
    // And the hazard is real: in bus context the same two arrays do agree,
    // which is why the caller has to pass the part's own class.
    expect(pinoutsAgree(LS373, transposed, "bus")).toBe("notation");
  });

  it("folds an EPROM's data bus across the two spellings", () => {
    const catalogue = ["VPP", "A12", "A7", "A6", "A5", "A4", "A3", "A2", "A1", "A0", "D0", "D1", "D2", "GND"];
    const datasheet = ["VPP", "A12", "A7", "A6", "A5", "A4", "A3", "A2", "A1", "A0", "Q0", "Q1", "Q2", "GND"];
    expect(pinoutsAgree(catalogue, datasheet, "bus")).toBe("notation");
  });

  it("refuses to compare pinouts of different lengths, or nothing at all", () => {
    expect(pinoutsAgree(LS373, LS373.slice(0, 14), "gate")).toBe("conflict");
    expect(pinoutsAgree([], [], "gate")).toBe("conflict");
  });
});
