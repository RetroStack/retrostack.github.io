/**
 * Section markers: Intro, Verse, Chorus over the arrangement.
 *
 * Templates and built-in songs came with them and the ruler drew them, but
 * nothing added, renamed, moved or removed one.
 */
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { addSection, removeSection, updateSection } from "@/tools/chiptune/lib/model/reducers";
import { SECTION_COLORS, SECTION_NAME_MAX_LENGTH, sectionNameFrom, sectionOnBar } from "@/tools/chiptune/lib/model/sectionMarkers";
import type { SectionMarker, Song } from "@/tools/chiptune/lib/types";

/** Sixteen rows to the bar, as a new song has them. */
const BAR = 16;
const marker = (id: string, bar: number, name: string): SectionMarker => ({ id, startRow: (bar - 1) * BAR, name, color: "#00f5ff" });
const songWith = (...sections: SectionMarker[]): Song => makeSong({ sections });
const names = (song: Song) => song.sections.map((section) => section.name);

describe("a section's name", () => {
  it("is the text without the space around it", () => {
    expect(sectionNameFrom("  Chorus ")).toBe("Chorus");
  });

  it("is no longer than a name on the ruler may be", () => {
    expect(sectionNameFrom("x".repeat(200))).toHaveLength(SECTION_NAME_MAX_LENGTH);
  });

  it("is nothing where nothing was typed", () => {
    expect(sectionNameFrom("   ")).toBeNull();
  });
});

describe("the section on a bar", () => {
  const song = songWith(marker("a", 1, "Intro"), marker("b", 9, "Verse"));

  it("is the marker that starts on the bar a row is in", () => {
    expect(sectionOnBar(song, 8 * BAR)?.name).toBe("Verse");
    // Any row of the bar: the marker is the bar's.
    expect(sectionOnBar(song, 8 * BAR + 7)?.name).toBe("Verse");
  });

  it("is none for a bar no marker starts on", () => {
    expect(sectionOnBar(song, 4 * BAR)).toBeNull();
  });
});

describe("addSection", () => {
  it("puts a marker at the start of the bar the row is in, and says so", () => {
    const made = addSection(songWith(), 2 * BAR + 5, "Bridge");

    expect(made.song.sections).toEqual([{ id: made.sectionId, startRow: 2 * BAR, name: "Bridge", color: SECTION_COLORS[0] }]);
    expect(made.label).toBe('Added section "Bridge" at bar 3');
  });

  it("keeps the markers in the order they come in the song", () => {
    const made = addSection(songWith(marker("a", 1, "Intro"), marker("c", 9, "Chorus")), 4 * BAR, "Verse");

    expect(names(made.song)).toEqual(["Intro", "Verse", "Chorus"]);
  });

  it("calls a marker Section until it is named, and gives each the next colour", () => {
    const first = addSection(songWith(), 0);
    const second = addSection(first.song, BAR);

    expect(names(second.song)).toEqual(["Section", "Section"]);
    expect(second.song.sections.map((section) => section.color)).toEqual([SECTION_COLORS[0], SECTION_COLORS[1]]);
    expect(new Set(second.song.sections.map((section) => section.id)).size).toBe(2);
  });

  it("starts no marker before the song does", () => {
    expect(addSection(songWith(), -40, "Intro").song.sections[0].startRow).toBe(0);
  });

  it("leaves the song it was given as it was", () => {
    const song = songWith(marker("a", 1, "Intro"));

    addSection(song, 4 * BAR, "Verse");

    expect(names(song)).toEqual(["Intro"]);
  });
});

describe("updateSection", () => {
  const song = songWith(marker("a", 1, "Intro"), marker("b", 9, "Verse"), marker("c", 17, "Chorus"));

  it("renames a marker, and says what to", () => {
    const made = updateSection(song, "b", { name: "Pre-Chorus" });

    expect(names(made.song)).toEqual(["Intro", "Pre-Chorus", "Chorus"]);
    expect(made.label).toBe('Renamed section to "Pre-Chorus"');
  });

  it("moves a marker to the start of another bar, and keeps the order", () => {
    const made = updateSection(song, "a", { startRow: 20 * BAR + 3 });

    expect(made.song.sections.map((section) => [section.name, section.startRow])).toEqual([
      ["Verse", 8 * BAR],
      ["Chorus", 16 * BAR],
      ["Intro", 20 * BAR],
    ]);
    expect(made.label).toBe('Moved section "Intro" to bar 21');
  });

  it("says both where both change", () => {
    expect(updateSection(song, "b", { name: "Drop", startRow: 4 * BAR }).label).toBe('Changed section "Drop", now at bar 5');
  });

  it("changes nothing for a marker that is not there", () => {
    expect(updateSection(song, "gone", { name: "X" }).song.sections).toEqual(song.sections);
  });
});

describe("removeSection", () => {
  it("takes the marker off, and says which", () => {
    const made = removeSection(songWith(marker("a", 1, "Intro"), marker("b", 9, "Verse")), "a");

    expect(names(made.song)).toEqual(["Verse"]);
    expect(made.label).toBe('Removed section "Intro"');
  });
});
