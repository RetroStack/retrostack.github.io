import { findTemplate, SONG_TEMPLATES } from "../templates";
import { findSongIssues } from "@/tools/chiptune/lib/model/diagnostics";
import { resolveSongEndRow, resolveSongTimeline, rowsPerBar } from "@/tools/chiptune/lib/model/arrangement";
import { validateSong } from "@/tools/chiptune/lib/model/validate";

describe("song templates", () => {
  it("offers a blank one and several laid-out ones", () => {
    expect(SONG_TEMPLATES.map((template) => template.id)).toContain("blank");
    expect(SONG_TEMPLATES.length).toBeGreaterThan(3);
  });

  it("gives every template a name, a summary and a description", () => {
    for (const template of SONG_TEMPLATES) {
      expect(template.name).toBeTruthy();
      expect(template.summary).toBeTruthy();
      expect(template.description.length).toBeGreaterThan(20);
    }
  });

  it.each(SONG_TEMPLATES.map((template) => [template.name, template] as const))(
    "%s builds a schema-valid song",
    (_name, template) => {
      const song = template.build("Test Song");
      const { issues } = validateSong(JSON.parse(JSON.stringify(song)));

      expect(issues).toEqual([]);
      expect(song.metadata.name).toBe("Test Song");
    },
  );

  it.each(SONG_TEMPLATES.filter((template) => template.id !== "blank").map((t) => [t.name, t] as const))(
    "%s gives every track somewhere to draw",
    (_name, template) => {
      // An empty *track* offers nowhere to draw; an empty clip opens straight
      // into the piano roll, which is the point of a template.
      const song = template.build("Test Song");
      const timeline = resolveSongTimeline(song);

      expect(song.tracks.length).toBeGreaterThan(0);
      for (const track of song.tracks) {
        const scheduled = timeline.get(track.id) ?? [];
        expect(scheduled.length).toBeGreaterThan(0);
        expect(scheduled[0].endRow).toBeGreaterThan(scheduled[0].startRow);
      }
    },
  );

  it.each(SONG_TEMPLATES.map((template) => [template.name, template] as const))(
    "%s raises no errors, only the expected empty-pattern notes",
    (_name, template) => {
      const song = template.build("Test Song");
      const errors = findSongIssues(song).filter((issue) => issue.severity === "error");

      expect(errors).toEqual([]);
    },
  );

  it("gives each template its own instruments rather than sharing one", () => {
    const song = findTemplate("chip-duel")!.build("Duel");
    const chips = new Set(Object.values(song.instruments).map((instrument) => instrument.chip));

    expect(chips).toEqual(new Set(["ay", "sid"]));
  });

  it("lays the full band out in named sections", () => {
    const song = findTemplate("full-band")!.build("Band");

    expect(song.sections.map((section) => section.name)).toEqual(["Intro", "Verse", "Chorus", "Outro"]);
    expect(song.tracks).toHaveLength(4);
    expect(resolveSongEndRow(song)).toBe(32 * rowsPerBar(song));
  });

  it("makes the blank template genuinely blank", () => {
    const song = findTemplate("blank")!.build("Nothing");

    expect(song.tracks).toEqual([]);
    expect(Object.keys(song.patterns)).toEqual([]);
  });

  it("finds nothing for an unknown id", () => {
    expect(findTemplate("nope")).toBeUndefined();
  });
});
