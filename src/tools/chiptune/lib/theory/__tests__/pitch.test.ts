import {
  A4_FREQUENCY,
  A4_MIDI,
  applyCents,
  centsToRatio,
  clampMidi,
  frequencyToMidi,
  MAX_MIDI,
  midiToFrequency,
  midiToName,
  MIN_MIDI,
  nameToMidi,
  octaveOf,
  pitchClass,
  transpose,
} from "../pitch";

describe("midiToFrequency", () => {
  it("puts A4 at concert pitch", () => {
    expect(midiToFrequency(A4_MIDI)).toBeCloseTo(A4_FREQUENCY, 10);
  });

  it("doubles frequency per octave", () => {
    expect(midiToFrequency(A4_MIDI + 12)).toBeCloseTo(880, 8);
    expect(midiToFrequency(A4_MIDI - 12)).toBeCloseTo(220, 8);
  });

  it("matches known reference pitches", () => {
    expect(midiToFrequency(60)).toBeCloseTo(261.626, 3); // middle C
    expect(midiToFrequency(0)).toBeCloseTo(8.176, 3);
    expect(midiToFrequency(127)).toBeCloseTo(12543.854, 2);
  });

  it("accepts fractional notes, which glides need", () => {
    const halfway = midiToFrequency(A4_MIDI + 0.5);
    expect(halfway).toBeGreaterThan(A4_FREQUENCY);
    expect(halfway).toBeLessThan(midiToFrequency(A4_MIDI + 1));
  });
});

describe("frequencyToMidi", () => {
  it("inverts midiToFrequency", () => {
    for (const midi of [0, 21, 60, 69, 100, 127]) {
      expect(frequencyToMidi(midiToFrequency(midi))).toBeCloseTo(midi, 8);
    }
  });

  it("floors non-positive frequencies rather than returning -Infinity", () => {
    expect(frequencyToMidi(0)).toBe(MIN_MIDI);
    expect(frequencyToMidi(-100)).toBe(MIN_MIDI);
  });
});

describe("pitchClass and octaveOf", () => {
  it("reports C as pitch class 0", () => {
    expect(pitchClass(60)).toBe(0);
    expect(pitchClass(72)).toBe(0);
  });

  it("wraps negative note numbers instead of returning a negative class", () => {
    expect(pitchClass(-1)).toBe(11);
    expect(pitchClass(-12)).toBe(0);
  });

  it("puts middle C in octave 4", () => {
    expect(octaveOf(60)).toBe(4);
    expect(octaveOf(59)).toBe(3);
    expect(octaveOf(0)).toBe(-1);
  });
});

describe("midiToName", () => {
  it("pads naturals with a dash so names are three characters wide", () => {
    expect(midiToName(60)).toBe("C-4");
    expect(midiToName(69)).toBe("A-4");
  });

  it("spells accidentals as sharps without padding", () => {
    expect(midiToName(61)).toBe("C#4");
    expect(midiToName(70)).toBe("A#4");
  });

  it("names the extremes of the range", () => {
    expect(midiToName(0)).toBe("C--1");
    expect(midiToName(127)).toBe("G-9");
  });
});

describe("nameToMidi", () => {
  it("round-trips every note in the range", () => {
    for (let midi = MIN_MIDI; midi <= MAX_MIDI; midi++) {
      expect(nameToMidi(midiToName(midi))).toBe(midi);
    }
  });

  it("accepts plain, tracker, lower-case and flat spellings", () => {
    expect(nameToMidi("C4")).toBe(60);
    expect(nameToMidi("C-4")).toBe(60);
    expect(nameToMidi("c4")).toBe(60);
    expect(nameToMidi("Db4")).toBe(61);
    expect(nameToMidi("  C4  ")).toBe(60);
  });

  it("returns null rather than note 0 for unparseable input", () => {
    for (const bad of ["", "H4", "C", "4", "C##4", "hello"]) {
      expect(nameToMidi(bad)).toBeNull();
    }
  });

  it("reads a single dash as tracker padding, not as a negative octave", () => {
    // "C-2" is C in octave 2, matching what midiToName emits. A negative octave
    // needs its own sign, as in "C--1".
    expect(nameToMidi("C-2")).toBe(36);
    expect(nameToMidi("C--1")).toBe(0);
  });

  it("returns null for notes outside the MIDI range", () => {
    expect(nameToMidi("C10")).toBeNull();
    expect(nameToMidi("C--2")).toBeNull();
  });
});

describe("clampMidi and transpose", () => {
  it("clamps to the representable range", () => {
    expect(clampMidi(-5)).toBe(MIN_MIDI);
    expect(clampMidi(200)).toBe(MAX_MIDI);
    expect(clampMidi(60)).toBe(60);
  });

  it("rounds fractional input", () => {
    expect(clampMidi(60.4)).toBe(60);
    expect(clampMidi(60.6)).toBe(61);
  });

  it("clamps rather than wrapping when transposing past the edge", () => {
    expect(transpose(120, 24)).toBe(MAX_MIDI);
    expect(transpose(5, -24)).toBe(MIN_MIDI);
    expect(transpose(60, 12)).toBe(72);
  });
});

describe("cents", () => {
  it("treats 100 cents as one semitone", () => {
    expect(centsToRatio(100)).toBeCloseTo(2 ** (1 / 12), 10);
    expect(centsToRatio(1200)).toBeCloseTo(2, 10);
    expect(centsToRatio(0)).toBe(1);
  });

  it("shifts a note number fractionally", () => {
    expect(applyCents(60, 50)).toBeCloseTo(60.5, 10);
    expect(applyCents(60, -100)).toBeCloseTo(59, 10);
  });
});
