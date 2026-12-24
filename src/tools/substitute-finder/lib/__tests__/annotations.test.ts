import { annotationsFor } from "../annotations";
import type { Fit, SubstitutionCandidate } from "@/tools/substitute-finder/lib/substitution/search";

const CANDIDATE: SubstitutionCandidate = {
  key: "24128AF",
  part: "24128AF",
  pinCount: 28,
  names: [],
  category: "eeprom",
  categoryClass: "memory",
};

function fitWith(parts: Partial<Fit>): Fit {
  return {
    candidate: CANDIDATE,
    outcome: "rework",
    offset: 0,
    matched: 26,
    tieOffs: [],
    reworks: [],
    sameFunction: true,
    needsCarrier: false,
    ...parts,
  };
}

describe("annotationsFor", () => {
  it("marks nothing when the part drops straight in", () => {
    expect(annotationsFor(fitWith({ outcome: "drop-in", matched: 28 })).size).toBe(0);
  });

  it("sends an address line to ground, and says which rail", () => {
    const marks = annotationsFor(
      fitWith({ tieOffs: [{ pin: 26, signal: "A13", to: "GND", why: "the socket does not drive it" }] }),
    );

    expect(marks.get(26)).toEqual({ mark: "tie-gnd", note: "▼ GND" });
  });

  it("sends a programming supply high", () => {
    const marks = annotationsFor(fitWith({ tieOffs: [{ pin: 1, signal: "VPP", to: "VCC", why: "out of program mode" }] }));

    expect(marks.get(1)).toEqual({ mark: "tie-vcc", note: "▲ VCC" });
  });

  it("notes what the board carries on a pin that has to be cut", () => {
    const marks = annotationsFor(
      fitWith({ reworks: [{ socketPin: 27, candidatePin: 27, socketWants: "PGM", candidateGives: "A14" }] }),
    );

    expect(marks.get(27)).toEqual({ mark: "cut", note: "PGM" });
  });

  it("says 'nothing' rather than leaving the note blank when the socket pin is idle", () => {
    const marks = annotationsFor(
      fitWith({ reworks: [{ socketPin: 24, candidatePin: 24, socketWants: "", candidateGives: "A9" }] }),
    );

    expect(marks.get(24)).toEqual({ mark: "cut", note: "nothing" });
  });

  it("rings a pin hanging past the socket, with nothing to compare it against", () => {
    const marks = annotationsFor(
      fitWith({ reworks: [{ socketPin: null, candidatePin: 28, socketWants: "", candidateGives: "VCC" }] }),
    );

    expect(marks.get(28)).toEqual({ mark: "outside" });
  });

  it("ignores a rework that names no candidate pin", () => {
    const marks = annotationsFor(
      fitWith({ reworks: [{ socketPin: 20, candidatePin: null, socketWants: "CE", candidateGives: "" }] }),
    );

    expect(marks.size).toBe(0);
  });

  it("lets a cut outrank a tie on the same pin - the iron comes out either way", () => {
    const marks = annotationsFor(
      fitWith({
        tieOffs: [{ pin: 27, signal: "A14", to: "GND", why: "the socket does not drive it" }],
        reworks: [{ socketPin: 27, candidatePin: 27, socketWants: "PGM", candidateGives: "A14" }],
      }),
    );

    expect(marks.get(27)).toEqual({ mark: "cut", note: "PGM" });
  });
});
