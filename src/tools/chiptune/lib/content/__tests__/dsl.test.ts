import { notes, pattern, repeat, rest } from "../dsl";

const OPTIONS = { instrumentId: "inst-1", idPrefix: "t" };

describe("notes", () => {
  it("puts one note per row token", () => {
    const result = notes("C-4 D-4 E-4", OPTIONS);

    expect(result.map((note) => note.startRow)).toEqual([0, 1, 2]);
    expect(result.map((note) => note.lengthRows)).toEqual([1, 1, 1]);
    expect(result.map((note) => note.pitch)).toEqual([60, 62, 64]);
  });

  it("holds a note across dots, which is how a part gets its rhythm", () => {
    const result = notes("C-4 . . . G-4 . . .", OPTIONS);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ startRow: 0, lengthRows: 4, pitch: 60 });
    expect(result[1]).toMatchObject({ startRow: 4, lengthRows: 4, pitch: 67 });
  });

  it("holds the final note to the end of the string", () => {
    expect(notes("C-4 . . .", OPTIONS)[0].lengthRows).toBe(4);
  });

  it("cuts a note on a rest, leaving a gap", () => {
    const result = notes("C-4 . - . G-4 .", OPTIONS);

    expect(result[0]).toMatchObject({ startRow: 0, lengthRows: 2 });
    expect(result[1]).toMatchObject({ startRow: 4, lengthRows: 2 });
  });

  it("accepts the tracker spellings of a note cut", () => {
    for (const cut of ["-", "---", "===", "off"]) {
      expect(notes(`C-4 ${cut} .`, OPTIONS)[0].lengthRows).toBe(1);
    }
  });

  it("starts a chord from one token", () => {
    const result = notes("[C-4 E-4 G-4] . . .", OPTIONS);

    expect(result).toHaveLength(3);
    expect(result.map((note) => note.pitch)).toEqual([60, 64, 67]);
    expect(result.every((note) => note.startRow === 0 && note.lengthRows === 4)).toBe(true);
  });

  it("accepts either separator inside a chord", () => {
    expect(notes("[C-4+E-4]", OPTIONS)).toHaveLength(2);
    expect(notes("[C-4,E-4]", OPTIONS)).toHaveLength(2);
  });

  it("reads sharps, flats and negative octaves", () => {
    expect(notes("A#1", OPTIONS)[0].pitch).toBe(34);
    expect(notes("Bb3", OPTIONS)[0].pitch).toBe(58);
    expect(notes("C-1", OPTIONS)[0].pitch).toBe(24);
  });

  it("transposes every note when asked", () => {
    expect(notes("C-4 E-4", { ...OPTIONS, transpose: 12 }).map((note) => note.pitch)).toEqual([72, 76]);
  });

  it("carries the instrument and velocity through", () => {
    const result = notes("C-4", { ...OPTIONS, velocity: 0.5 });
    expect(result[0]).toMatchObject({ instrumentId: "inst-1", velocity: 0.5 });
  });

  it("gives deterministic ids, so a failing test names the same note twice", () => {
    expect(notes("C-4 E-4", OPTIONS).map((note) => note.id)).toEqual(
      notes("C-4 E-4", OPTIONS).map((note) => note.id),
    );
  });

  it("throws on a typo rather than quietly dropping a note", () => {
    expect(() => notes("C-4 H-4", OPTIONS)).toThrow(/H-4/);
  });

  it("produces nothing from an empty spec", () => {
    expect(notes("", OPTIONS)).toEqual([]);
    expect(notes("   ", OPTIONS)).toEqual([]);
  });

  it("sorts by row so the renderer's cursor only moves forward", () => {
    const result = notes("[G-4 C-4] . E-4", OPTIONS);
    const rows = result.map((note) => note.startRow);
    expect(rows).toEqual([...rows].sort((a, b) => a - b));
  });
});

describe("pattern", () => {
  it("builds a pattern of the stated length", () => {
    const result = pattern("Bass", 16, "C-2 . . . G-1 . . .", OPTIONS);

    expect(result.name).toBe("Bass");
    expect(result.lengthRows).toBe(16);
    expect(result.notes).toHaveLength(2);
  });

  it("merges layers, so a drum part reads as one line per drum", () => {
    const result = pattern("Drums", 8, "C-2 . . . C-2 . . .", {
      ...OPTIONS,
      layers: [{ spec: ". . D-2 . . . D-2 .", instrumentId: "snare" }],
    });

    expect(result.notes).toHaveLength(4);
    expect(result.notes.filter((note) => note.instrumentId === "snare")).toHaveLength(2);
  });

  it("trims a note that would run past the loop point", () => {
    // A part written to the end of the bar is normal; cutting at the boundary is
    // exactly what the renderer does anyway.
    const result = pattern("Lead", 4, "C-4 . . . . . . .", OPTIONS);

    expect(result.notes).toHaveLength(1);
    expect(result.notes[0].lengthRows).toBe(4);
  });

  it("drops a note that starts past the end entirely", () => {
    const result = pattern("Lead", 4, ". . . . C-4", OPTIONS);
    expect(result.notes).toEqual([]);
  });
});

describe("repeat and rest", () => {
  it("repeats a cell the stated number of times", () => {
    expect(repeat("C-2 .", 3)).toBe("C-2 . C-2 . C-2 .");
  });

  it("never repeats fewer than once", () => {
    expect(repeat("C-2", 0)).toBe("C-2");
  });

  it("pads with holds", () => {
    expect(rest(3)).toBe(". . .");
    expect(rest(0)).toBe("");
  });

  it("composes into a part of the length you counted on", () => {
    const result = pattern("Bass", 16, repeat("C-2 . . .", 4), OPTIONS);
    expect(result.notes).toHaveLength(4);
    expect(result.notes.every((note) => note.lengthRows === 4)).toBe(true);
  });
});
