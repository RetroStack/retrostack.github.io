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
});
