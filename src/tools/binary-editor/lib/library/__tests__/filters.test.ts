/**
 * Whether the binary library has a filter on, and how many: what lights the
 * Clear button and the count beside "Filters".
 */
import { countActiveDropdownFilters, createEmptyFilterState, hasActiveFilters, type LibraryFilterState } from "@/tools/binary-editor/lib/library/filters";

/** Every filter the library has but the search, each with a value that turns it on. */
const DROPDOWNS: Partial<LibraryFilterState> = {
  fileSizeFilters: ["0-1kb"],
  originFilters: ["uploaded"],
  dateRangeFilters: ["today"],
  manufacturerFilters: ["Tandy"],
  systemFilters: ["TRS-80 Model I"],
  chipFilters: ["2716"],
  localeFilters: ["US"],
  tagFilters: ["rom"],
  sourceFilters: ["a dump"],
  isPinnedFilters: ["pinned"],
};
const withFilter = (filter: Partial<LibraryFilterState>): LibraryFilterState => ({ ...createEmptyFilterState(), ...filter });

describe("the binary library's filters", () => {
  it("has the ten dropdowns and the search, and no other field", () => {
    expect(Object.keys(createEmptyFilterState()).sort()).toEqual([...Object.keys(DROPDOWNS), "searchQuery"].sort());
  });

  it("is not filtered, and counts none, when nothing is set", () => {
    expect(hasActiveFilters(createEmptyFilterState())).toBe(false);
    expect(countActiveDropdownFilters(createEmptyFilterState())).toBe(0);
  });

  it.each(Object.entries(DROPDOWNS))("is filtered by %s alone, and counts it as one", (field, value) => {
    const filters = withFilter({ [field]: value });

    expect(hasActiveFilters(filters)).toBe(true);
    expect(countActiveDropdownFilters(filters)).toBe(1);
  });

  it("is filtered by a search alone, which is not one of the counted dropdowns", () => {
    const filters = withFilter({ searchQuery: "kernal" });

    expect(hasActiveFilters(filters)).toBe(true);
    expect(countActiveDropdownFilters(filters)).toBe(0);
  });

  it("counts each dropdown once, however many values it has", () => {
    expect(countActiveDropdownFilters(withFilter(DROPDOWNS))).toBe(10);
    expect(countActiveDropdownFilters(withFilter({ tagFilters: ["rom", "basic", "dos"], chipFilters: ["2716", "2732"] }))).toBe(2);
  });
});
