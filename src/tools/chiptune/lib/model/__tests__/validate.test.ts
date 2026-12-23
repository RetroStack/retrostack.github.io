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
