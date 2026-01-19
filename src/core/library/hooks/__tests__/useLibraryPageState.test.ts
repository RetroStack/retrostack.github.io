import { renderHook, act } from "@testing-library/react";
import { useLibraryPageState } from "../useLibraryPageState";

describe("useLibraryPageState", () => {
  describe("view mode", () => {
    it("initializes with default view mode 'grid'", () => {
      const { result } = renderHook(() => useLibraryPageState());
      expect(result.current.viewMode).toBe("grid");
    });

    it("accepts custom initial view mode", () => {
      const { result } = renderHook(() =>
        useLibraryPageState({ initialViewMode: "list" }),
      );
      expect(result.current.viewMode).toBe("list");
    });

    it("updates view mode when setViewMode is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setViewMode("list");
      });

      expect(result.current.viewMode).toBe("list");
    });
  });

  describe("selection mode", () => {
    it("initializes with selection mode disabled", () => {
      const { result } = renderHook(() => useLibraryPageState());

      expect(result.current.selectionMode).toBe(false);
      expect(result.current.selectedIds.size).toBe(0);
      expect(result.current.hasSelection).toBe(false);
      expect(result.current.selectionCount).toBe(0);
    });

    it("enters selection mode when enterSelectionMode is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.enterSelectionMode();
      });

      expect(result.current.selectionMode).toBe(true);
    });

    it("exits selection mode and clears selection when exitSelectionMode is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      // Enter selection mode and select some items
      act(() => {
        result.current.enterSelectionMode();
        result.current.toggleSelection("item-1", true);
        result.current.toggleSelection("item-2", true);
      });

      expect(result.current.selectionMode).toBe(true);
      expect(result.current.selectedIds.size).toBe(2);

      // Exit selection mode
      act(() => {
        result.current.exitSelectionMode();
      });

      expect(result.current.selectionMode).toBe(false);
      expect(result.current.selectedIds.size).toBe(0);
    });

    it("toggles individual item selection", () => {
      const { result } = renderHook(() => useLibraryPageState());

      // Select an item
      act(() => {
        result.current.toggleSelection("item-1", true);
      });

      expect(result.current.selectedIds.has("item-1")).toBe(true);
      expect(result.current.hasSelection).toBe(true);
      expect(result.current.selectionCount).toBe(1);

      // Deselect the item
      act(() => {
        result.current.toggleSelection("item-1", false);
      });

      expect(result.current.selectedIds.has("item-1")).toBe(false);
      expect(result.current.hasSelection).toBe(false);
    });

    it("selects all items when selectAll is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      const ids = ["item-1", "item-2", "item-3"];

      act(() => {
        result.current.selectAll(ids);
      });

      expect(result.current.selectedIds.size).toBe(3);
      expect(result.current.selectedIds.has("item-1")).toBe(true);
      expect(result.current.selectedIds.has("item-2")).toBe(true);
      expect(result.current.selectedIds.has("item-3")).toBe(true);
      expect(result.current.selectionCount).toBe(3);
    });

    it("clears all selection when clearSelection is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      // Select some items
      act(() => {
        result.current.toggleSelection("item-1", true);
        result.current.toggleSelection("item-2", true);
      });

      expect(result.current.selectedIds.size).toBe(2);

      // Clear selection
      act(() => {
        result.current.clearSelection();
      });

      expect(result.current.selectedIds.size).toBe(0);
      expect(result.current.hasSelection).toBe(false);
    });
  });

  describe("delete modal state", () => {
    it("initializes with no delete id and not deleting", () => {
      const { result } = renderHook(() => useLibraryPageState());

      expect(result.current.deleteId).toBeNull();
      expect(result.current.isDeleting).toBe(false);
    });

    it("sets delete id when setDeleteId is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setDeleteId("item-123");
      });

      expect(result.current.deleteId).toBe("item-123");
    });

    it("clears delete id when setDeleteId is called with null", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setDeleteId("item-123");
      });

      act(() => {
        result.current.setDeleteId(null);
      });

      expect(result.current.deleteId).toBeNull();
    });

    it("tracks isDeleting state", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setIsDeleting(true);
      });

      expect(result.current.isDeleting).toBe(true);

      act(() => {
        result.current.setIsDeleting(false);
      });

      expect(result.current.isDeleting).toBe(false);
    });
  });

  describe("delete multiple modal state", () => {
    it("initializes with empty delete multiple ids and not deleting", () => {
      const { result } = renderHook(() => useLibraryPageState());

      expect(result.current.deleteMultipleIds).toEqual([]);
      expect(result.current.isDeletingMultiple).toBe(false);
    });

    it("tracks isDeletingMultiple state", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setIsDeletingMultiple(true);
      });

      expect(result.current.isDeletingMultiple).toBe(true);

      act(() => {
        result.current.setIsDeletingMultiple(false);
      });

      expect(result.current.isDeletingMultiple).toBe(false);
    });

    it("populates delete multiple ids from selection when confirmDeleteMultiple is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      // Select some items
      act(() => {
        result.current.toggleSelection("item-1", true);
        result.current.toggleSelection("item-2", true);
        result.current.toggleSelection("item-3", true);
      });

      // Confirm delete multiple
      act(() => {
        result.current.confirmDeleteMultiple();
      });

      expect(result.current.deleteMultipleIds).toHaveLength(3);
      expect(result.current.deleteMultipleIds).toContain("item-1");
      expect(result.current.deleteMultipleIds).toContain("item-2");
      expect(result.current.deleteMultipleIds).toContain("item-3");
    });

    it("clears delete multiple ids when clearDeleteMultiple is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      // Select an item first
      act(() => {
        result.current.toggleSelection("item-1", true);
      });

      // Then confirm delete multiple
      act(() => {
        result.current.confirmDeleteMultiple();
      });

      expect(result.current.deleteMultipleIds).toHaveLength(1);

      // Clear
      act(() => {
        result.current.clearDeleteMultiple();
      });

      expect(result.current.deleteMultipleIds).toEqual([]);
    });
  });

  describe("rename modal state", () => {
    it("initializes with no rename state", () => {
      const { result } = renderHook(() => useLibraryPageState());

      expect(result.current.renameId).toBeNull();
      expect(result.current.renameName).toBe("");
      expect(result.current.isRenaming).toBe(false);
    });

    it("starts rename with id and name when startRename is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.startRename("item-123", "Original Name");
      });

      expect(result.current.renameId).toBe("item-123");
      expect(result.current.renameName).toBe("Original Name");
    });

    it("updates rename name when setRenameName is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.startRename("item-123", "Original Name");
      });

      act(() => {
        result.current.setRenameName("New Name");
      });

      expect(result.current.renameName).toBe("New Name");
    });

    it("updates isRenaming when setIsRenaming is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setIsRenaming(true);
      });

      expect(result.current.isRenaming).toBe(true);
    });

    it("clears rename state when cancelRename is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.startRename("item-123", "Original Name");
        result.current.setIsRenaming(true);
      });

      act(() => {
        result.current.cancelRename();
      });

      expect(result.current.renameId).toBeNull();
      expect(result.current.renameName).toBe("");
      expect(result.current.isRenaming).toBe(false);
    });

    it("clears rename state when completeRename is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.startRename("item-123", "Original Name");
        result.current.setRenameName("New Name");
        result.current.setIsRenaming(true);
      });

      act(() => {
        result.current.completeRename();
      });

      expect(result.current.renameId).toBeNull();
      expect(result.current.renameName).toBe("");
      expect(result.current.isRenaming).toBe(false);
    });
  });

  describe("edit metadata modal state", () => {
    it("initializes with no edit metadata id", () => {
      const { result } = renderHook(() => useLibraryPageState());

      expect(result.current.editMetadataId).toBeNull();
    });

    it("sets edit metadata id when setEditMetadataId is called", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setEditMetadataId("item-123");
      });

      expect(result.current.editMetadataId).toBe("item-123");
    });

    it("clears edit metadata id when setEditMetadataId is called with null", () => {
      const { result } = renderHook(() => useLibraryPageState());

      act(() => {
        result.current.setEditMetadataId("item-123");
      });

      act(() => {
        result.current.setEditMetadataId(null);
      });

      expect(result.current.editMetadataId).toBeNull();
    });
  });

  describe("function reference stability", () => {
    it("returns stable function references across rerenders", () => {
      const { result, rerender } = renderHook(() => useLibraryPageState());

      const initialFunctions = {
        setViewMode: result.current.setViewMode,
        enterSelectionMode: result.current.enterSelectionMode,
        exitSelectionMode: result.current.exitSelectionMode,
        toggleSelection: result.current.toggleSelection,
        selectAll: result.current.selectAll,
        clearSelection: result.current.clearSelection,
        setDeleteId: result.current.setDeleteId,
        confirmDeleteMultiple: result.current.confirmDeleteMultiple,
        clearDeleteMultiple: result.current.clearDeleteMultiple,
        startRename: result.current.startRename,
        setRenameName: result.current.setRenameName,
        setIsRenaming: result.current.setIsRenaming,
        cancelRename: result.current.cancelRename,
        completeRename: result.current.completeRename,
        setEditMetadataId: result.current.setEditMetadataId,
      };

      rerender();

      // Check that all function references are stable
      expect(result.current.enterSelectionMode).toBe(initialFunctions.enterSelectionMode);
      expect(result.current.exitSelectionMode).toBe(initialFunctions.exitSelectionMode);
      expect(result.current.toggleSelection).toBe(initialFunctions.toggleSelection);
      expect(result.current.selectAll).toBe(initialFunctions.selectAll);
      expect(result.current.clearSelection).toBe(initialFunctions.clearSelection);
      expect(result.current.clearDeleteMultiple).toBe(initialFunctions.clearDeleteMultiple);
      expect(result.current.startRename).toBe(initialFunctions.startRename);
      expect(result.current.cancelRename).toBe(initialFunctions.cancelRename);
      expect(result.current.completeRename).toBe(initialFunctions.completeRename);
    });
  });
});
