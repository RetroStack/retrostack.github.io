import { renderHook } from "@testing-library/react";
import { useDropdownFiltering, DropdownOption } from "../useDropdownFiltering";

describe("useDropdownFiltering", () => {
  const createOptions = (labels: string[]): DropdownOption<string>[] =>
    labels.map((label) => ({ value: label.toLowerCase().replace(/\s/g, "-"), label }));

  describe("alphabetic sorting", () => {
    it("returns options sorted alphabetically by label", () => {
      const options = createOptions(["Zebra", "Apple", "Mango"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Apple", "Mango", "Zebra"]);
    });

    it("handles options that are already sorted", () => {
      const options = createOptions(["Alpha", "Beta", "Gamma"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Alpha", "Beta", "Gamma"]);
    });

    it("handles single option", () => {
      const options = createOptions(["Only"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
        })
      );

      expect(result.current).toHaveLength(1);
      expect(result.current[0].label).toBe("Only");
    });

    it("handles empty options array", () => {
      const { result } = renderHook(() =>
        useDropdownFiltering({
          options: [],
          searchQuery: "",
        })
      );

      expect(result.current).toEqual([]);
    });

    it("sorts case-insensitively using localeCompare", () => {
      const options = createOptions(["banana", "Apple", "cherry"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Apple", "banana", "cherry"]);
    });
  });

  describe("numeric sorting", () => {
    it("sorts numerically when numericSort is true", () => {
      const options = createOptions(["10", "2", "1", "20"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
          numericSort: true,
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["1", "2", "10", "20"]);
    });

    it("handles decimal numbers in numeric sort", () => {
      const options = createOptions(["2.5", "1.1", "10.0", "2.1"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
          numericSort: true,
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["1.1", "2.1", "2.5", "10.0"]);
    });

    it("handles negative numbers in numeric sort", () => {
      const options = createOptions(["-5", "10", "-20", "0"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
          numericSort: true,
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["-20", "-5", "0", "10"]);
    });

    it("falls back to alphabetic sort for non-numeric labels when numericSort is true", () => {
      const options = createOptions(["Zebra", "Apple", "Mango"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
          numericSort: true,
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Apple", "Mango", "Zebra"]);
    });

    it("handles mixed numeric and non-numeric labels with numericSort", () => {
      const options = createOptions(["10", "Apple", "2", "Banana"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
          numericSort: true,
        })
      );

      // When comparing numeric to non-numeric, one will be NaN and fall back to localeCompare
      // "10" vs "Apple": 10 is valid, "Apple" is NaN -> localeCompare
      // "2" vs "10": both valid -> numeric comparison
      const labels = result.current.map((o) => o.label);
      // The numeric ones should be sorted numerically among themselves
      const numericIndices = labels.map((l, i) => (!isNaN(parseFloat(l)) ? i : -1)).filter((i) => i >= 0);
      const numericLabels = numericIndices.map((i) => labels[i]);
      expect(numericLabels).toEqual(["2", "10"]);
    });
  });

  describe("filtering", () => {
    it("filters options by search query case-insensitively", () => {
      const options = createOptions(["Apple", "Apricot", "Banana", "Cherry"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "ap",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Apple", "Apricot"]);
    });

    it("returns all options when search is empty string", () => {
      const options = createOptions(["Apple", "Banana", "Cherry"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
        })
      );

      expect(result.current).toHaveLength(3);
    });

    it("returns all options when search is whitespace only", () => {
      const options = createOptions(["Apple", "Banana", "Cherry"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "   ",
        })
      );

      expect(result.current).toHaveLength(3);
    });

    it("trims whitespace from search query before filtering", () => {
      const options = createOptions(["Apple", "Apricot", "Banana"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "  ap  ",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Apple", "Apricot"]);
    });

    it("returns empty array when no options match", () => {
      const options = createOptions(["Apple", "Banana", "Cherry"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "xyz",
        })
      );

      expect(result.current).toEqual([]);
    });

    it("matches substring within label", () => {
      const options = createOptions(["Pineapple", "Apple", "Grapefruit"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "apple",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Apple", "Pineapple"]);
    });

    it("matches with different case variations", () => {
      const options = createOptions(["APPLE", "Apple", "apple"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "APPLE",
        })
      );

      expect(result.current).toHaveLength(3);
    });
  });

  describe("combined sorting and filtering", () => {
    it("sorts first then filters", () => {
      const options = createOptions(["Pear", "Peach", "Apple", "Plum"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "pe",
        })
      );

      // Should be sorted alphabetically then filtered
      expect(result.current.map((o) => o.label)).toEqual(["Peach", "Pear"]);
    });

    it("applies numeric sort then filters", () => {
      const options = createOptions(["100", "20", "200", "10", "25"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "2",
          numericSort: true,
        })
      );

      // Numeric sort: 10, 20, 25, 100, 200
      // Filter by "2": 20, 25, 200
      expect(result.current.map((o) => o.label)).toEqual(["20", "25", "200"]);
    });
  });

  describe("memoization", () => {
    it("returns stable reference when inputs are unchanged", () => {
      const options = createOptions(["Apple", "Banana"]);

      const { result, rerender } = renderHook(
        ({ options, searchQuery }) =>
          useDropdownFiltering({
            options,
            searchQuery,
          }),
        {
          initialProps: { options, searchQuery: "" },
        }
      );

      const firstResult = result.current;

      // Rerender with same props
      rerender({ options, searchQuery: "" });

      expect(result.current).toBe(firstResult);
    });

    it("returns new reference when options change", () => {
      const options1 = createOptions(["Apple", "Banana"]);
      const options2 = createOptions(["Cherry", "Date"]);

      const { result, rerender } = renderHook(
        ({ options, searchQuery }) =>
          useDropdownFiltering({
            options,
            searchQuery,
          }),
        {
          initialProps: { options: options1, searchQuery: "" },
        }
      );

      const firstResult = result.current;

      rerender({ options: options2, searchQuery: "" });

      expect(result.current).not.toBe(firstResult);
    });

    it("returns new reference when searchQuery changes", () => {
      const options = createOptions(["Apple", "Banana"]);

      const { result, rerender } = renderHook(
        ({ options, searchQuery }) =>
          useDropdownFiltering({
            options,
            searchQuery,
          }),
        {
          initialProps: { options, searchQuery: "" },
        }
      );

      const firstResult = result.current;

      rerender({ options, searchQuery: "app" });

      expect(result.current).not.toBe(firstResult);
    });

    it("returns new reference when numericSort changes", () => {
      const options = createOptions(["10", "2", "1"]);

      const { result, rerender } = renderHook(
        ({ options, searchQuery, numericSort }) =>
          useDropdownFiltering({
            options,
            searchQuery,
            numericSort,
          }),
        {
          initialProps: { options, searchQuery: "", numericSort: false },
        }
      );

      const firstResult = result.current;

      rerender({ options, searchQuery: "", numericSort: true });

      expect(result.current).not.toBe(firstResult);
    });
  });

  describe("edge cases", () => {
    it("handles options with special characters in labels", () => {
      const options = createOptions(["C++", "C#", "F#", "C"]);

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "#",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["C#", "F#"]);
    });

    it("handles options with numeric values", () => {
      const options: DropdownOption<number>[] = [
        { value: 1, label: "One" },
        { value: 2, label: "Two" },
        { value: 3, label: "Three" },
      ];

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "t",
        })
      );

      expect(result.current.map((o) => o.label)).toEqual(["Three", "Two"]);
      expect(result.current.map((o) => o.value)).toEqual([3, 2]);
    });

    it("preserves option value during sort and filter", () => {
      const options: DropdownOption<string>[] = [
        { value: "z-value", label: "Aardvark" },
        { value: "a-value", label: "Zebra" },
      ];

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
        })
      );

      expect(result.current[0]).toEqual({ value: "z-value", label: "Aardvark" });
      expect(result.current[1]).toEqual({ value: "a-value", label: "Zebra" });
    });

    it("does not mutate original options array", () => {
      const options = createOptions(["Zebra", "Apple", "Mango"]);
      const originalOrder = options.map((o) => o.label);

      renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "",
        })
      );

      expect(options.map((o) => o.label)).toEqual(originalOrder);
    });

    it("handles labels with leading/trailing spaces", () => {
      const options: DropdownOption<string>[] = [
        { value: "a", label: " Apple " },
        { value: "b", label: "Banana" },
      ];

      const { result } = renderHook(() =>
        useDropdownFiltering({
          options,
          searchQuery: "apple",
        })
      );

      expect(result.current).toHaveLength(1);
      expect(result.current[0].label).toBe(" Apple ");
    });
  });
});
