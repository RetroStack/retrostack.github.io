import { render, screen } from "@testing-library/react";
import { LibraryFilters, type LibraryFiltersProps } from "../LibraryFilters";

/** What the bar says about the filters in force: the number on its toggle, and whether it offers to clear them. */
function shown(filters: Partial<LibraryFiltersProps> = {}) {
  render(
    <LibraryFilters
      searchQuery=""
      onSearchChange={() => {}}
      availableSizes={[{ width: 8, height: 8 }]}
      widthFilters={[]}
      heightFilters={[]}
      onSizeFilterChange={() => {}}
      totalCount={3}
      filteredCount={3}
      {...filters}
    />,
  );
  return {
    badge: screen.getByRole("button", { name: "Show filters" }).textContent,
    offersClear: screen.queryByRole("button", { name: "Clear Filters" }) !== null,
  };
}

const ONE_OF_EACH: Partial<LibraryFiltersProps>[] = [
  { widthFilters: [8] },
  { heightFilters: [16] },
  { characterCountFilters: [256] },
  { manufacturerFilters: ["Commodore"] },
  { systemFilters: ["PET"] },
  { chipFilters: ["901447-10"] },
  { localeFilters: ["English"] },
  { tagFilters: ["favourite"] },
  { sourceFilters: ["dump"] },
  { isPinnedFilters: ["pinned"] },
  { originFilters: ["built-in"] },
];

describe("LibraryFilters", () => {
  it("shows no count and nothing to clear when no filter is set", () => {
    expect(shown()).toEqual({ badge: "", offersClear: false });
  });

  it.each(ONE_OF_EACH.map((filters) => [Object.keys(filters)[0], filters] as const))(
    "counts %s as one active filter",
    (_name, filters) => {
      expect(shown(filters)).toEqual({ badge: "1", offersClear: true });
    },
  );

  it("counts a category once however many values it holds, and adds the categories up", () => {
    const filters: Partial<LibraryFiltersProps> = {
      widthFilters: [8, 16],
      manufacturerFilters: ["Commodore", "Apple"],
      originFilters: ["built-in"],
    };

    expect(shown(filters)).toEqual({ badge: "3", offersClear: true });
  });

  it("counts every category at once", () => {
    expect(shown(Object.assign({}, ...ONE_OF_EACH))).toEqual({ badge: "11", offersClear: true });
  });

  it("offers to clear a search, which is not counted among the filters", () => {
    expect(shown({ searchQuery: "pet" })).toEqual({ badge: "", offersClear: true });
  });
});
