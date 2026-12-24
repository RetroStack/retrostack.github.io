/**
 * A library page's filters, kept as the one object the filter functions take.
 */
import { act, renderHook } from "@testing-library/react";
import { createEmptyBaseFilterState, type BaseLibraryFilterState } from "@/core/lib/filters/filterState";
import { useLibraryFilterState } from "../useLibraryFilterState";

interface Filters extends BaseLibraryFilterState {
  sizeFilters: number[];
}
const createEmpty = (): Filters => ({ ...createEmptyBaseFilterState(), sizeFilters: [] });
const mount = () => renderHook(() => useLibraryFilterState(createEmpty));

describe("useLibraryFilterState", () => {
  it("starts with nothing filtered", () => {
    expect(mount().result.current.filters).toEqual(createEmpty());
  });

  it("sets one field and leaves the others as they were", () => {
    const { result } = mount();
    const before = result.current.filters;

    act(() => result.current.setField("tagFilters", ["rom"]));

    expect(result.current.filters).toEqual({ ...createEmpty(), tagFilters: ["rom"] });
    // The lists nobody touched are the same lists: what is memoised on them is not redone.
    expect(result.current.filters.chipFilters).toBe(before.chipFilters);
  });

  it("is not changed by a field given the value it has, so a page that turns back to its first page on a change does not", () => {
    const { result } = mount();
    act(() => result.current.setField("searchQuery", "apple"));
    const before = result.current.filters;

    act(() => result.current.setField("searchQuery", "apple"));
    act(() => result.current.setField("chipFilters", before.chipFilters));
    act(() => result.current.setFields({ searchQuery: "apple", tagFilters: before.tagFilters }));

    expect(result.current.filters).toBe(before);
  });

  it("sets several fields at once, and several one after another", () => {
    const { result } = mount();

    act(() => result.current.setFields({ sizeFilters: [8], localeFilters: ["US"] }));
    act(() => {
      result.current.setField("searchQuery", "apple");
      result.current.setField("tagFilters", ["rom"]);
    });

    expect(result.current.filters).toEqual({ ...createEmpty(), sizeFilters: [8], localeFilters: ["US"], searchQuery: "apple", tagFilters: ["rom"] });
  });

  it("replaces everything, and clears back to nothing filtered", () => {
    const { result } = mount();

    act(() => result.current.setFilters({ ...createEmpty(), sourceFilters: ["a dump"], isPinnedFilters: ["pinned"] }));
    expect(result.current.filters.sourceFilters).toEqual(["a dump"]);

    act(() => result.current.clear());
    expect(result.current.filters).toEqual(createEmpty());
  });

  describe("choosing manufacturers", () => {
    /** Tandy makes the Model I and the CoCo; Apple the Apple II. */
    const madeBy = (manufacturers: string[]) => (systems: string[]) =>
      systems.filter((system) => (manufacturers.includes("Tandy") && system !== "Apple II") || (manufacturers.includes("Apple") && system === "Apple II"));

    it("drops the chosen systems the chosen manufacturers do not make", () => {
      const { result } = mount();
      act(() => result.current.setField("systemFilters", ["TRS-80 Model I", "Apple II"]));

      act(() => result.current.setManufacturers(["Tandy"], madeBy(["Tandy"])));

      expect(result.current.filters.manufacturerFilters).toEqual(["Tandy"]);
      expect(result.current.filters.systemFilters).toEqual(["TRS-80 Model I"]);
    });

    it("leaves the chosen systems alone when no manufacturer is chosen: every system is on offer again", () => {
      const { result } = mount();
      act(() => result.current.setFields({ manufacturerFilters: ["Tandy"], systemFilters: ["TRS-80 Model I"] }));
      const prune = jest.fn(() => []);

      act(() => result.current.setManufacturers([], prune));

      expect(result.current.filters.manufacturerFilters).toEqual([]);
      expect(result.current.filters.systemFilters).toEqual(["TRS-80 Model I"]);
      expect(prune).not.toHaveBeenCalled();
    });

    it("prunes the systems as they are when it lands, not as they were when it was called", () => {
      const { result } = mount();

      act(() => {
        result.current.setField("systemFilters", ["Apple II", "CoCo"]);
        result.current.setManufacturers(["Tandy"], madeBy(["Tandy"]));
      });

      expect(result.current.filters.systemFilters).toEqual(["CoCo"]);
    });
  });
});
