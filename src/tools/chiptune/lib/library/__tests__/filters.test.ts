import {
  countActiveSongFilters,
  createEmptySongFilters,
  filterAndSortSongs,
  filterSongs,
  getAvailableAuthors,
  getAvailableChipOptions,
  getAvailableTags,
  hasActiveSongFilters,
  sortSongs,
  type SongFilterState,
} from "../filters";
import type { SongListItem } from "../listItem";

function item(overrides: Partial<SongListItem>): SongListItem {
  return {
    id: "song-1",
    name: "Song",
    createdAt: 0,
    updatedAt: 0,
    song: {} as SongListItem["song"],
    trackCount: 1,
    patternCount: 1,
    noteCount: 1,
    chipsKey: "ay",
    bpm: 120,
    bars: 4,
    durationSeconds: 8,
    ...overrides,
  };
}

const NEON = item({ id: "neon", name: "Neon Arcade", chipsKey: "ay+sid", bpm: 128, durationSeconds: 60, tags: ["demo", "lead"], author: "Marcel", updatedAt: 300 });
const LULLABY = item({ id: "lullaby", name: "SID Lullaby", chipsKey: "sid", bpm: 76, durationSeconds: 25, tags: ["calm"], author: "Ada", updatedAt: 200, description: "A quiet filter study" });
const BLIP = item({ id: "blip", name: "Blip Test", chipsKey: "ay", bpm: 120, durationSeconds: 4, updatedAt: 100 });
const ALL = [NEON, LULLABY, BLIP];

function filters(overrides: Partial<SongFilterState> = {}): SongFilterState {
  return { ...createEmptySongFilters(), ...overrides };
}

describe("filter state helpers", () => {
  it("starts with nothing narrowing the list", () => {
    expect(hasActiveSongFilters(createEmptySongFilters())).toBe(false);
    expect(countActiveSongFilters(createEmptySongFilters())).toBe(0);
  });

  it("treats a whitespace-only search as no search", () => {
    expect(hasActiveSongFilters(filters({ searchQuery: "   " }))).toBe(false);
  });

  it("counts each dropdown once regardless of how many values it holds", () => {
    expect(countActiveSongFilters(filters({ chipFilters: ["ay", "sid"], tagFilters: ["demo"] }))).toBe(2);
  });

  it("leaves search out of the dropdown badge but not out of 'anything active'", () => {
    const state = filters({ searchQuery: "neon" });
    expect(countActiveSongFilters(state)).toBe(0);
    expect(hasActiveSongFilters(state)).toBe(true);
  });
});

describe("filterSongs", () => {
  it("searches name, description, author and tags", () => {
    expect(filterSongs(ALL, filters({ searchQuery: "neon" }))).toEqual([NEON]);
    expect(filterSongs(ALL, filters({ searchQuery: "filter study" }))).toEqual([LULLABY]);
    expect(filterSongs(ALL, filters({ searchQuery: "ada" }))).toEqual([LULLABY]);
    expect(filterSongs(ALL, filters({ searchQuery: "calm" }))).toEqual([LULLABY]);
  });

  it("matches the chip filter on the exact combination, not on a substring", () => {
    // "ay" must not sweep in the "ay+sid" song — they are different hardware setups.
    expect(filterSongs(ALL, filters({ chipFilters: ["ay"] }))).toEqual([BLIP]);
    expect(filterSongs(ALL, filters({ chipFilters: ["ay+sid"] }))).toEqual([NEON]);
    expect(filterSongs(ALL, filters({ chipFilters: ["ay", "sid"] }))).toEqual([LULLABY, BLIP]);
  });

  it("keeps a song when it carries any of the selected tags", () => {
    expect(filterSongs(ALL, filters({ tagFilters: ["lead", "calm"] }))).toEqual([NEON, LULLABY]);
  });

  it("drops songs with no author when an author filter is on", () => {
    expect(filterSongs(ALL, filters({ authorFilters: ["Marcel"] }))).toEqual([NEON]);
  });

  it("splits on pinned state", () => {
    const pinned = { ...BLIP, isPinned: true };
    const items = [NEON, pinned];

    expect(filterSongs(items, filters({ isPinnedFilters: ["pinned"] }))).toEqual([pinned]);
    expect(filterSongs(items, filters({ isPinnedFilters: ["not-pinned"] }))).toEqual([NEON]);
    expect(filterSongs(items, filters({ isPinnedFilters: ["pinned", "not-pinned"] }))).toEqual(items);
  });

  it("combines filters with AND", () => {
    expect(filterSongs(ALL, filters({ searchQuery: "s", chipFilters: ["sid"] }))).toEqual([LULLABY]);
  });
});

describe("sortSongs", () => {
  it("sorts by name in both directions", () => {
    expect(sortSongs(ALL, "name", "asc").map((s) => s.id)).toEqual(["blip", "neon", "lullaby"]);
    expect(sortSongs(ALL, "name", "desc").map((s) => s.id)).toEqual(["lullaby", "neon", "blip"]);
  });

  it("sorts by the musical fields", () => {
    expect(sortSongs(ALL, "bpm", "asc").map((s) => s.id)).toEqual(["lullaby", "blip", "neon"]);
    expect(sortSongs(ALL, "durationSeconds", "desc").map((s) => s.id)).toEqual(["neon", "lullaby", "blip"]);
  });

  it("keeps pinned songs first whatever the sort says", () => {
    const pinnedBlip = { ...BLIP, isPinned: true };
    const sorted = sortSongs([NEON, LULLABY, pinnedBlip], "name", "asc");

    expect(sorted[0].id).toBe("blip");
    expect(sorted.slice(1).map((s) => s.id)).toEqual(["neon", "lullaby"]);
  });

  it("does not mutate the input", () => {
    const input = [...ALL];
    sortSongs(input, "name", "asc");
    expect(input).toEqual(ALL);
  });
});

describe("filterAndSortSongs", () => {
  it("filters first, then sorts what survives", () => {
    const result = filterAndSortSongs(ALL, filters({ searchQuery: "s" }), "bpm", "asc");
    expect(result.map((s) => s.id)).toEqual(["lullaby", "blip"]);
  });
});

describe("available option builders", () => {
  it("offers each chip combination once, labelled for humans", () => {
    expect(getAvailableChipOptions([...ALL, BLIP])).toEqual([
      { value: "ay", label: "AY" },
      { value: "ay+sid", label: "AY + SID" },
      { value: "sid", label: "SID" },
    ]);
  });

  it("omits the empty chip key so 'No tracks' never becomes a filter", () => {
    expect(getAvailableChipOptions([item({ chipsKey: "" })])).toEqual([]);
  });

  it("collects tags and authors without duplicates", () => {
    expect(getAvailableTags(ALL).map((option) => option.value)).toEqual(["calm", "demo", "lead"]);
    expect(getAvailableAuthors(ALL).map((option) => option.value)).toEqual(["Ada", "Marcel"]);
  });
});
