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
