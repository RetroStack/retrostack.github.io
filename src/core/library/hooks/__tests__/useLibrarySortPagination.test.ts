import { useEffect } from "react";
import { renderHook, act } from "@testing-library/react";
import { useLibrarySortPagination } from "../useLibrarySortPagination";

// Mock localStorage
const createMockStorage = () => {
  const store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      Object.keys(store).forEach((key) => delete store[key]);
    }),
    get length() {
      return Object.keys(store).length;
    },
    key: jest.fn((index: number) => Object.keys(store)[index] || null),
    _store: store,
  } as Storage & { _store: Record<string, string> };
};

// Type for sort field
type TestSortField = "name" | "date" | "size";

// Default storage keys
const storageKeys = {
  sortField: "test-sort-field",
  sortDirection: "test-sort-direction",
  pageSize: "test-page-size",
};

describe("useLibrarySortPagination", () => {
  describe("initialization", () => {
    it("initializes with default values when storage is empty", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      expect(result.current.sortField).toBe("name");
      expect(result.current.sortDirection).toBe("asc");
      expect(result.current.pageSize).toBe(20);
      expect(result.current.currentPage).toBe(1);
    });

    it("accepts custom default values", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "date",
          defaultSortDirection: "desc",
          defaultPageSize: 50,
          storageKeys,
          storage,
        }),
      );

      expect(result.current.sortField).toBe("date");
      expect(result.current.sortDirection).toBe("desc");
      expect(result.current.pageSize).toBe(50);
    });

    it("loads persisted values from storage via lazy initialization", () => {
      const storage = createMockStorage();
      storage._store["test-sort-field"] = "size";
      storage._store["test-sort-direction"] = "desc";
      storage._store["test-page-size"] = "50";

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      // Values should be loaded from storage via lazy initialization
      expect(result.current.sortField).toBe("size");
      expect(result.current.sortDirection).toBe("desc");
      expect(result.current.pageSize).toBe(50);
    });
  });

  describe("sort field", () => {
    it("updates sort field when setSortField is called", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.setSortField("date");
      });

      expect(result.current.sortField).toBe("date");
    });

    it("persists sort field to storage", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.setSortField("size");
      });

      expect(storage.setItem).toHaveBeenCalledWith("test-sort-field", "size");
    });
  });

  describe("sort direction", () => {
    it("toggles sort direction when toggleSortDirection is called", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      expect(result.current.sortDirection).toBe("asc");

      act(() => {
        result.current.toggleSortDirection();
      });

      expect(result.current.sortDirection).toBe("desc");

      act(() => {
        result.current.toggleSortDirection();
      });

      expect(result.current.sortDirection).toBe("asc");
    });

    it("sets sort direction when setSortDirection is called", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.setSortDirection("desc");
      });

      expect(result.current.sortDirection).toBe("desc");
    });

    it("persists sort direction to storage", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.toggleSortDirection();
      });

      expect(storage.setItem).toHaveBeenCalledWith("test-sort-direction", "desc");
    });
  });

  describe("pagination", () => {
    it("updates current page when setCurrentPage is called", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.setCurrentPage(5);
      });

      expect(result.current.currentPage).toBe(5);
    });

    it("updates page size when setPageSize is called", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.setPageSize(50);
      });

      expect(result.current.pageSize).toBe(50);
    });

    it("resets to first page when page size changes", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      // Go to page 3
      act(() => {
        result.current.setCurrentPage(3);
      });

      expect(result.current.currentPage).toBe(3);

      // Change page size
      act(() => {
        result.current.setPageSize(50);
      });

      expect(result.current.currentPage).toBe(1);
    });

    it("persists page size to storage", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.setPageSize(50);
      });

      expect(storage.setItem).toHaveBeenCalledWith("test-page-size", "50");
    });

    it("resets to first page when resetToFirstPage is called", () => {
      const storage = createMockStorage();

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      act(() => {
        result.current.setCurrentPage(5);
      });

      expect(result.current.currentPage).toBe(5);

      act(() => {
        result.current.resetToFirstPage();
      });

      expect(result.current.currentPage).toBe(1);
    });
  });

  describe("storage error handling", () => {
    it("handles storage errors gracefully during save", () => {
      const storage = createMockStorage();
      storage.setItem = jest.fn(() => {
        throw new Error("Storage full");
      });

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      // Should not throw
      act(() => {
        result.current.setSortField("date");
      });

      expect(result.current.sortField).toBe("date");
    });

    it("handles storage errors gracefully during load", () => {
      const storage = createMockStorage();
      storage.getItem = jest.fn(() => {
        throw new Error("Storage unavailable");
      });

      const { result } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      // Should use defaults
      expect(result.current.sortField).toBe("name");
      expect(result.current.sortDirection).toBe("asc");
    });
  });

  describe("function reference stability", () => {
    it("returns stable function references across rerenders", () => {
      const storage = createMockStorage();

      const { result, rerender } = renderHook(() =>
        useLibrarySortPagination<TestSortField>({
          defaultSortField: "name",
          storageKeys,
          storage,
        }),
      );

      const initialFunctions = {
        setSortField: result.current.setSortField,
        toggleSortDirection: result.current.toggleSortDirection,
        setSortDirection: result.current.setSortDirection,
        setCurrentPage: result.current.setCurrentPage,
        setPageSize: result.current.setPageSize,
        resetToFirstPage: result.current.resetToFirstPage,
      };

      rerender();

      expect(result.current.setSortField).toBe(initialFunctions.setSortField);
      expect(result.current.toggleSortDirection).toBe(initialFunctions.toggleSortDirection);
      expect(result.current.setSortDirection).toBe(initialFunctions.setSortDirection);
      expect(result.current.setCurrentPage).toBe(initialFunctions.setCurrentPage);
      expect(result.current.setPageSize).toBe(initialFunctions.setPageSize);
      expect(result.current.resetToFirstPage).toBe(initialFunctions.resetToFirstPage);
    });
  });

  /*
   * What was stored was used as it came. A sort field the library no longer
   * has, left by an earlier version, sorted by nothing until the reader
   * chose another; a direction that is neither was neither.
   */
  describe("stored values that are not a sort", () => {
    const mount = (stored: Record<string, string>, sortFields?: readonly TestSortField[]) => {
      const storage = createMockStorage();
      for (const [key, value] of Object.entries(stored)) storage._store[key] = value;
      return renderHook(() => useLibrarySortPagination<TestSortField>({ defaultSortField: "name", defaultSortDirection: "desc", storageKeys, storage, sortFields })).result;
    };

    it("sorts by the default where the stored field is not one of the library's", () => {
      expect(mount({ "test-sort-field": "colour" }, ["name", "date", "size"]).current.sortField).toBe("name");
      expect(mount({ "test-sort-field": "size" }, ["name", "date", "size"]).current.sortField).toBe("size");
    });

    it("takes the stored field on trust only where the library does not say which fields it has", () => {
      expect(mount({ "test-sort-field": "colour" }).current.sortField).toBe("colour");
    });

    it("sorts in the default direction where the stored one is neither", () => {
      expect(mount({ "test-sort-direction": "sideways" }).current.sortDirection).toBe("desc");
      expect(mount({ "test-sort-direction": "asc" }).current.sortDirection).toBe("asc");
    });
  });

  /*
   * A list in a new order, or narrowed by a filter, is a different list: page
   * three of the old one is nowhere in particular in it, and may not exist.
   * Only the binary library went back to the first page on a new sort, and
   * every library went back on a new filter from an effect of its own.
   */
  describe("going back to the first page", () => {
    const onPageThree = (resetOn?: unknown) => {
      const hook = renderHook(({ filters }) => useLibrarySortPagination<TestSortField>({ defaultSortField: "name", storageKeys, storage: createMockStorage(), resetOn: filters }), {
        initialProps: { filters: resetOn },
      });
      act(() => hook.result.current.setCurrentPage(3));
      expect(hook.result.current.currentPage).toBe(3);
      return hook;
    };

    it("goes back when the list is sorted by another field", () => {
      const { result } = onPageThree();

      act(() => result.current.setSortField("date"));

      expect(result.current.currentPage).toBe(1);
    });

    it("goes back when the direction is set, and when it is toggled", () => {
      const { result } = onPageThree();

      act(() => result.current.setSortDirection("desc"));
      expect(result.current.currentPage).toBe(1);

      act(() => result.current.setCurrentPage(3));
      act(() => result.current.toggleSortDirection());
      expect(result.current.currentPage).toBe(1);
    });

    it("goes back when the filters it is given change, and stays when they are the same ones", () => {
      const filters = { search: "" };
      const { result, rerender } = onPageThree(filters);

      rerender({ filters });
      expect(result.current.currentPage).toBe(3);

      rerender({ filters: { search: "apple" } });
      expect(result.current.currentPage).toBe(1);
    });

    it("never shows the narrowed list on the old page first", () => {
      // What reaches the screen, render by render.
      const shown: number[] = [];
      const { result, rerender } = renderHook(
        ({ filters }) => {
          const hook = useLibrarySortPagination<TestSortField>({ defaultSortField: "name", storageKeys, storage: createMockStorage(), resetOn: filters });
          useEffect(() => {
            shown.push(hook.currentPage);
          });
          return hook;
        },
        { initialProps: { filters: "a" } },
      );
      act(() => result.current.setCurrentPage(3));
      shown.length = 0;

      rerender({ filters: "b" });

      // Reset from an effect, the list was drawn once at page three of the new filter and then again.
      expect(shown).toEqual([1]);
    });

    it("lets a page set after a sort stand, as a caller that sets both does", () => {
      const { result } = onPageThree();

      act(() => result.current.setSortField("size"));
      act(() => result.current.setCurrentPage(2));

      expect(result.current.currentPage).toBe(2);
    });
  });
});
