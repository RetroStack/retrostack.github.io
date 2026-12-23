/**
 * What the validator reports when a file is not the shape it claims.
 *
 * `validate.ts` opens with "Repairs are reported, never silent", and one whole
 * field slipped through that: a `tracks` that was not an array at all was
 * coerced to `[]` and then compared against `[]`, so `0 !== 0` was false and
 * nothing was said. `{"tracks": "not-an-array"}` imported as a 0-track song with
 * a clean bill of health.
 */
import { validateSong } from "../validate";

describe("validating a song's tracks", () => {
  it("reports a tracks field that is not a list", () => {
    const { song, issues } = validateSong({ schemaVersion: 1, metadata: { name: "Probe" }, tracks: "not-an-array" });

    expect(song).not.toBeNull();
    expect(song!.tracks).toEqual([]);
    expect(issues.map((i) => i.path)).toContain("tracks");
  });

  it("reports elements it had to drop", () => {
    const { song, issues } = validateSong({ schemaVersion: 1, metadata: { name: "Probe" }, tracks: [{ chip: "ay" }, "not-a-track", 42] });

    expect(song!.tracks).toHaveLength(1);
    expect(issues.filter((i) => i.path === "tracks")).toHaveLength(1);
  });

  it("says nothing about a tracks list that is fine", () => {
    // The positive control: without it the tests above pass against a validator
    // that complains about everything.
    const { song, issues } = validateSong({ schemaVersion: 1, metadata: { name: "Probe" }, tracks: [{ chip: "ay", name: "Lead" }] });

    expect(song!.tracks).toHaveLength(1);
    expect(issues.filter((i) => i.path === "tracks")).toEqual([]);
  });

  it("says nothing when tracks is simply absent", () => {
    // Absent is not malformed — a template with no tracks yet is legitimate.
    const { issues } = validateSong({ schemaVersion: 1, metadata: { name: "Probe" } });

    expect(issues.filter((i) => i.path === "tracks")).toEqual([]);
  });
});

describe("what a song's issues quote from the file", () => {
  // An issue is shown on the page and handed to an agent. Three of them
  // quoted the file as it came: a schema version, a pattern's id and a
  // track's name can each be as long as whoever wrote the file likes.
  const long = "x".repeat(10_000);
  const longest = (issues: { path: string; message: string }[]) => Math.max(...issues.map((issue) => issue.path.length + issue.message.length));

  it("is cut short for a schema version", () => {
    const { issues } = validateSong({ schemaVersion: long, metadata: { name: "Probe" } });

    const issue = issues.find((entry) => entry.path === "schemaVersion")!;
    expect(issue.message).toBe(`Unknown schema version ${"x".repeat(64)}…; loaded as version 1.`);
  });

  it("is cut short for a pattern's id, in the path of a dropped pattern and of dropped notes", () => {
    const { issues } = validateSong({
      schemaVersion: 1,
      metadata: { name: "Probe" },
      patterns: { [long]: "not-a-pattern", [`y${long}`]: { lengthRows: 16, notes: ["not-a-note"] } },
    });

    const paths = issues.map((issue) => issue.path).filter((path) => path.startsWith("patterns."));
    expect(paths).toEqual([`patterns.${"x".repeat(64)}…`, `patterns.y${"x".repeat(63)}….notes`]);
    expect(longest(issues)).toBeLessThan(200);
  });

  it("is cut short for a track's name", () => {
    const { issues } = validateSong({ schemaVersion: 1, metadata: { name: "Probe" }, tracks: [{ chip: "ay", name: long, chipConfig: { kind: "sid" } }] });

    const issue = issues.find((entry) => entry.path === "tracks[0].chipConfig")!;
    expect(issue.message).toBe(`Rebuilt mismatched chip settings for ${"x".repeat(64)}….`);
  });

  it("is left as it is when it is of ordinary length", () => {
    const { issues } = validateSong({ schemaVersion: 2, metadata: { name: "Probe" }, patterns: { p1: 7 }, tracks: [{ chip: "ay", name: "Lead", chipConfig: {} }] });

    expect(issues.map((issue) => `${issue.path}: ${issue.message}`)).toEqual(
      expect.arrayContaining(["schemaVersion: Unknown schema version 2; loaded as version 1.", "patterns.p1: Dropped a malformed pattern.", "tracks[0].chipConfig: Rebuilt mismatched chip settings for Lead."]),
    );
  });
});

/*
 * An optional macro a file gives with no steps, or as something that is not
 * a macro at all, was read as an empty macro. The editor stores "no macro"
 * as null, and code that asks "is there a macro" asks for exactly that.
 */
describe("an instrument's optional macros, from a file", () => {
  const read = (instrument: Record<string, unknown>) =>
    validateSong({ schemaVersion: 1, metadata: { name: "Probe" }, instruments: { lead: { id: "lead", name: "Lead", ...instrument } } }).song!.instruments.lead;

  it("reads a pulse-width macro with no steps as no macro", () => {
    expect(read({ chip: "sid", pulseWidthMacro: { steps: [] } })).toMatchObject({ pulseWidthMacro: null });
  });

  it.each([
    ["with no steps", { steps: [] }],
    ["that is not a macro", "hiss"],
    ["that is a number", 7],
  ])("reads a noise macro %s as no macro", (_what, noiseMacro) => {
    expect(read({ chip: "ay", noiseMacro })).toMatchObject({ noiseMacro: null });
  });

  it("fills a macro that is not one from the chip's default, as it does a missing one", () => {
    const missing = read({ chip: "sid" });
    expect(read({ chip: "sid", pulseWidthMacro: "wide" })).toMatchObject({ pulseWidthMacro: (missing as { pulseWidthMacro: unknown }).pulseWidthMacro });
  });

  it("keeps a macro that has steps, and one given as null", () => {
    expect(read({ chip: "sid", pulseWidthMacro: { steps: [100, 3000], loopStart: 0 } })).toMatchObject({
      pulseWidthMacro: { steps: [100, 3000], loopStart: 0, releaseStart: null },
    });
    expect(read({ chip: "sid", pulseWidthMacro: null })).toMatchObject({ pulseWidthMacro: null });
  });
});

/*
 * Edits find a note, a clip or a track by its id. A file could give two the
 * same one, and it was kept: moving one note then moved both, deleting one
 * deleted both, and a MIDI export gave the second of two tracks the first
 * one's notes. The app makes ids that cannot repeat; a file written by hand,
 * or to do harm, can.
 */
describe("ids a song file repeats", () => {
  const note = (id: string, startRow: number) => ({ id, startRow, lengthRows: 1, pitch: 60, instrumentId: "lead", velocity: 1 });
  const pattern = (notes: unknown[]) => ({ name: "P", lengthRows: 16, notes });
  const clip = (id: string, startRow: number) => ({ id, patternId: "a", startRow, loopMode: "once", repeats: 1, transposeSemitones: 0 });
  const track = (id: string, clips: unknown[] = []) => ({ id, name: id, chip: "ay", chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz: 1_773_400, stereoMode: "mono" }, clips });
  const read = (parts: Record<string, unknown>) => validateSong({ schemaVersion: 1, metadata: { name: "Probe" }, tempo: { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 }, ...parts });
  const about = (issues: Array<{ path: string; message: string }>, path: string) => issues.filter((issue) => issue.path === path).map((issue) => issue.message);

  it("gives the second of two notes with one id, in one pattern, an id of its own", () => {
    const { song, issues } = read({ patterns: { a: pattern([note("n", 0), note("n", 4), note("m", 8), note("n", 12)]) } });

    const ids = song!.patterns.a.notes.map((entry) => entry.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    // The first keeps the id, so whatever pointed at it still does.
    expect(ids[0]).toBe("n");
    expect(song!.patterns.a.notes.map((entry) => entry.startRow)).toEqual([0, 4, 8, 12]);
    expect(about(issues, "patterns.a.notes")).toEqual(["2 notes repeated an id used before, and were given new ones."]);
  });

  it("leaves alone an id that two patterns each use once", () => {
    const { song, issues } = read({ patterns: { a: pattern([note("n", 0)]), b: pattern([note("n", 0)]) } });

    expect([song!.patterns.a.notes[0].id, song!.patterns.b.notes[0].id]).toEqual(["n", "n"]);
    expect(issues.filter((issue) => issue.message.includes("repeated"))).toEqual([]);
  });

  it("does the same for the clips of a track", () => {
    const { song, issues } = read({ patterns: { a: pattern([note("n", 0)]) }, tracks: [track("t", [clip("c", 0), clip("c", 16)])] });

    const ids = song!.tracks[0].clips.map((entry) => entry.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(about(issues, "tracks[0].clips")).toEqual(["1 clip repeated an id used before, and was given a new one."]);
  });

  it("does the same for tracks, chords and section markers", () => {
    const { song, issues } = read({
      tracks: [track("t"), track("t")],
      chords: [
        { id: "c", startRow: 0, lengthRows: 4, root: 0, quality: "major" },
        { id: "c", startRow: 4, lengthRows: 4, root: 5, quality: "major" },
      ],
      sections: [
        { id: "s", startRow: 0, name: "Intro", color: "#00f5ff" },
        { id: "s", startRow: 16, name: "Verse", color: "#00f5ff" },
      ],
    });

    for (const list of [song!.tracks, song!.chords, song!.sections]) {
      expect(list).toHaveLength(2);
      expect(new Set(list.map((entry) => entry.id)).size).toBe(2);
    }
    expect(about(issues, "tracks")).toEqual(["1 track repeated an id used before, and was given a new one."]);
    expect(about(issues, "chords")).toEqual(["1 chord repeated an id used before, and was given a new one."]);
    expect(about(issues, "sections")).toEqual(["1 section marker repeated an id used before, and was given a new one."]);
  });

  it("does not hand out an id that another item already has", () => {
    const { song } = read({ patterns: { a: pattern([note("n", 0), note("n", 4), note("n-2", 8)]) } });

    expect(new Set(song!.patterns.a.notes.map((entry) => entry.id)).size).toBe(3);
  });

  /*
   * A file can repeat one id as often as it likes. Looking for a free number
   * from 2 again for every repeat made that quadratic: a few hundred thousand
   * notes with one id, which a file of a few megabytes holds, froze the tab.
   * The search now goes on from where the last one for that id stopped.
   */
  it("renames a great many repeats of one id in time that grows with their number, not its square", () => {
    const COUNT = 200_000;
    const notes = Array.from({ length: COUNT }, (_, index) => note("n", index % 16));
    const started = performance.now();

    const { song, issues } = read({ patterns: { a: pattern(notes) } });

    // Quadratic, this is twenty thousand million lookups: many minutes. Linear, well
    // under a second, and five on a loaded machine that is also counting coverage,
    // which is what a bound of five seconds met. The bound only has to tell the two apart.
    expect(performance.now() - started).toBeLessThan(60_000);
    const ids = new Set(song!.patterns.a.notes.map((entry) => entry.id));
    expect(ids.size).toBe(COUNT);
    expect(about(issues, "patterns.a.notes")).toEqual([`${COUNT - 1} notes repeated an id used before, and were given new ones.`]);
  }, 120_000);

  it("still finds a free number where the file has taken the first ones itself", () => {
    const { song } = read({ patterns: { a: pattern([note("n", 0), note("n-2", 1), note("n-3", 2), note("n", 3), note("n", 4), note("n", 5)]) } });

    expect(song!.patterns.a.notes.map((entry) => entry.id)).toEqual(["n", "n-2", "n-3", "n-4", "n-5", "n-6"]);
  });

  it("says nothing about a song whose ids are all its own", () => {
    const { issues } = read({ patterns: { a: pattern([note("n", 0), note("m", 4)]) }, tracks: [track("t", [clip("c", 0)]), track("u")] });

    expect(issues.filter((issue) => issue.message.includes("repeated"))).toEqual([]);
  });
});
