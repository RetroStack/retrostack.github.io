/**
 * The substitution search, against known hardware.
 *
 * The pinouts below are the real ones, written out rather than read from the
 * catalogue, so the suite states the hardware fact independently of whatever
 * the generator last produced. The expected answers are the adapters people
 * actually build.
 */
import { placePin, offsetsFor, rowOf } from "../geometry";
import { fitInto, findSubstitutes, type SubstitutionCandidate, type Socket } from "../search";

// prettier-ignore
const P2732 = ["A7","A6","A5","A4","A3","A2","A1","A0","D0","D1","D2","GND",
               "D3","D4","D5","D6","D7","/CE","A10","/OE/VPP","A11","A9","A8","VCC"];
// prettier-ignore
const P2764 = ["VPP","A12","A7","A6","A5","A4","A3","A2","A1","A0","D0","D1","D2","GND",
               "D3","D4","D5","D6","D7","/CE","A10","/OE","A11","A9","A8","NC","/PGM","VCC"];
// prettier-ignore
const P27128 = ["VPP","A12","A7","A6","A5","A4","A3","A2","A1","A0","D0","D1","D2","GND",
                "D3","D4","D5","D6","D7","/CE","A10","/OE","A11","A9","A8","A13","/PGM","VCC"];
// prettier-ignore
const P27256 = ["VPP","A12","A7","A6","A5","A4","A3","A2","A1","A0","D0","D1","D2","GND",
                "D3","D4","D5","D6","D7","/CE","A10","/OE","A11","A9","A8","A13","A14","VCC"];
// prettier-ignore
const LS00 = ["1A","1B","1Y","2A","2B","2Y","GND","3Y","3A","3B","4Y","4A","4B","VCC"];

function rom(part: string, names: string[], depth: number, code?: string): SubstitutionCandidate {
  return {
    key: part,
    part,
    pinCount: names.length,
    names,
    category: "eprom",
    categoryClass: "memory",
    memDepth: depth,
    memWidthBits: 8,
    ...(code ? { functionCode: code } : {}),
  };
}

const socket2732: Socket = {
  part: "2732",
  pinCount: 24,
  names: P2732,
  category: "eprom",
  memDepth: 4096,
  memWidthBits: 8,
};
const socket2764: Socket = {
  part: "2764",
  pinCount: 28,
  names: P2764,
  category: "eprom",
  memDepth: 8192,
  memWidthBits: 8,
};

describe("geometry", () => {
  it("places a 24-pin part two rows down a 28-pin socket", () => {
    // The standard EPROM adapter: pin 1 of the smaller part lands on pin 3.
    expect(placePin(1, 24, 28, 2)).toBe(3);
    expect(placePin(12, 24, 28, 2)).toBe(14); // bottom left
    expect(placePin(13, 24, 28, 2)).toBe(15); // bottom right
    expect(placePin(24, 24, 28, 2)).toBe(26); // top right
  });

  it("offers every offset the packages allow, and none when they do not fit", () => {
    expect(offsetsFor(24, 28)).toEqual([0, 1, 2]);
    expect(offsetsFor(14, 14)).toEqual([0]);
    expect(offsetsFor(24, 25)).toEqual([]); // odd pin count
    expect(offsetsFor(28, 24)).toEqual([]); // small and large the wrong way round
  });

  it("counts rows from the top down both sides", () => {
    expect(rowOf(1, 24)).toBe(1);
    expect(rowOf(12, 24)).toBe(12);
    expect(rowOf(13, 24)).toBe(12);
    expect(rowOf(24, 24)).toBe(1);
  });
});

describe("a bigger ROM in a smaller socket", () => {
  it("puts a 2764 in a 2732 socket two rows down, with A12 grounded", () => {
    const fit = fitInto(socket2732, rom("2764", P2764, 8192))!;
    expect(fit.offset).toBe(2);
    expect(fit.needsCarrier).toBe(true);
    expect(fit.sameFunction).toBe(true);

    // The extra address line goes low, and the programming pins go high.
    expect(fit.tieOffs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ signal: "A12", to: "GND" }),
        expect.objectContaining({ signal: "VPP", to: "VCC" }),
        expect.objectContaining({ signal: "/PGM", to: "VCC" }),
      ]),
    );

    // And the real work: the '32 multiplexes OE and VPP onto one pin, and the
    // '64's supply is outside the socket entirely.
    const reworked = fit.reworks.map((r) => r.socketWants || r.candidateGives);
    expect(reworked).toEqual(expect.arrayContaining(["/OE/VPP", "VCC"]));
  });
});

describe("same socket, bigger part", () => {
  it("takes a 27128 for a 2764 with one pin tied off", () => {
    // Pin 26 is NC on the '64 and A13 on the '128. An unconnected address line
    // floats, so this is a tie-off and not a free match.
    const fit = fitInto(socket2764, rom("27128", P27128, 16384))!;
    expect(fit.offset).toBe(0);
    expect(fit.reworks).toEqual([]);
    expect(fit.tieOffs).toEqual([expect.objectContaining({ pin: 26, signal: "A13", to: "GND" })]);
    expect(fit.outcome).toBe("tie-off");
  });

  it("takes a 27256 for a 2764 with one cut - pin 27 is /PGM there and A14 here", () => {
    const fit = fitInto(socket2764, rom("27256", P27256, 32768))!;
    expect(fit.reworks).toHaveLength(1);
    expect(fit.reworks[0]).toMatchObject({ socketPin: 27, socketWants: "/PGM", candidateGives: "A14" });
    expect(fit.outcome).toBe("rework");
  });
});

describe("the trap", () => {
  const ls00Socket: Socket = { part: "74LS00", pinCount: 14, names: LS00, category: "gate", functionCode: "00" };
  const ls08: SubstitutionCandidate = {
    key: "74LS08",
    part: "74LS08",
    pinCount: 14,
    names: LS00, // identical: the role layer flattens every gate pin
    category: "gate",
    categoryClass: "logic",
    functionCode: "08",
  };

  it("sees that a 74LS08 fits a 74LS00 socket perfectly", () => {
    const fit = fitInto(ls00Socket, ls08)!;
    expect(fit.reworks).toEqual([]);
    expect(fit.tieOffs).toEqual([]);
    expect(fit.matched).toBe(14);
  });

  it("and still does not offer it, because it is an AND gate", () => {
    // The corpus's largest identical-footprint group holds 67 parts including
    // a NAND, a NOR, an AND, an OR and an XOR. Fitting is not substituting.
    expect(fitInto(ls00Socket, ls08)!.sameFunction).toBe(false);
    expect(findSubstitutes(ls00Socket, [ls08])).toEqual([]);
    expect(findSubstitutes(ls00Socket, [ls08], { includeDifferentFunction: true })).toHaveLength(1);
  });
});

describe("findSubstitutes", () => {
  const candidates = [
    rom("2764", P2764, 8192),
    rom("27128", P27128, 16384),
    rom("27256", P27256, 32768),
    rom("2716", P2732.slice(0, 24), 2048),
  ];

  it("ranks least work first", () => {
    const fits = findSubstitutes(socket2764, candidates);
    expect(fits.map((f) => f.candidate.part)).toEqual(["27128", "27256"]);
    expect(fits[0].outcome).toBe("tie-off");
    expect(fits[1].outcome).toBe("rework");
  });

  /*
   * With parts that do a different job let in, they were ranked with the
   * rest by how much work they need. A part that only fits needs none, so it
   * came out on top: an AND gate listed above every real stand-in for a NAND.
   */
  it("ranks every part that does the same job before one that only fits", () => {
    // Pin for pin a 2764, and half its width: it drops in, and holds the wrong thing.
    const narrow: SubstitutionCandidate = { ...rom("2764N", P2764, 8192), memWidthBits: 4 };
    const fits = findSubstitutes(socket2764, [narrow, ...candidates], { includeDifferentFunction: true });

    expect(fits.map((fit) => [fit.candidate.part, fit.outcome, fit.sameFunction])).toEqual([
      ["27128", "tie-off", true],
      ["27256", "rework", true],
      ["2764N", "drop-in", false],
    ]);
  });

  it("keeps the parts that do the same job when the list is cut short", () => {
    const narrow: SubstitutionCandidate = { ...rom("2764N", P2764, 8192), memWidthBits: 4 };
    const fits = findSubstitutes(socket2764, [narrow, ...candidates], { includeDifferentFunction: true, limit: 2 });

    expect(fits.map((fit) => fit.candidate.part)).toEqual(["27128", "27256"]);
  });

  it("will not offer a smaller memory for a larger socket", () => {
    // A 2716 fits a 2732 socket mechanically and holds half the data.
    const fits = findSubstitutes(socket2732, [rom("2716", P2732, 2048)]);
    expect(fits).toEqual([]);
  });

  it("never offers the part that is already in the socket", () => {
    expect(findSubstitutes(socket2764, [rom("2764", P2764, 8192)])).toEqual([]);
  });
});
