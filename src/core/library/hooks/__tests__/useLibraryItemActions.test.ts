import { renderHook, act } from "@testing-library/react";
import { useLibraryItemActions } from "../useLibraryItemActions";
import { useLibraryPageState } from "../useLibraryPageState";
import { describeVfsError, VfsError } from "@/core/vfs/lib/errors";

// Mock item type
interface TestItem {
  metadata: {
    id: string;
    name: string;
  };
}

// Mock metadata type
interface TestMetadata {
  name: string;
  description?: string;
}

// Test item factory
function createTestItem(id: string, name: string): TestItem {
  return { metadata: { id, name } };
}

// Mock toast
const createMockToast = () => ({
  success: jest.fn(),
  error: jest.fn(),
});

// Mock async functions
const createMockOperations = () => ({
  deleteItem: jest.fn().mockResolvedValue(undefined),
  deleteMultiple: jest.fn().mockResolvedValue(undefined),
  renameItem: jest.fn().mockResolvedValue(undefined),
  updateMetadata: jest.fn().mockResolvedValue(undefined),
  togglePinned: jest.fn().mockResolvedValue(undefined),
});

describe("useLibraryItemActions", () => {
  describe("delete handlers", () => {
    it("handleDelete sets deleteId in pageState", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.actions.handleDelete("item-1");
      });

      expect(result.current.pageState.deleteId).toBe("item-1");
    });

    it("confirmDelete calls deleteItem and shows success toast", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      // Set deleteId first
      act(() => {
        result.current.pageState.setDeleteId("item-1");
      });

      // Call confirmDelete
      await act(async () => {
        await result.current.actions.confirmDelete();
      });

      expect(ops.deleteItem).toHaveBeenCalledWith("item-1");
      expect(toast.success).toHaveBeenCalledWith('Deleted "Item 1"');
      expect(result.current.pageState.deleteId).toBeNull();
    });

    it("confirmDelete shows error toast on failure", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      ops.deleteItem.mockRejectedValue(new Error("Delete failed"));
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.pageState.setDeleteId("item-1");
      });

      await act(async () => {
        await result.current.actions.confirmDelete();
      });

      expect(toast.error).toHaveBeenCalledWith('Could not delete "Item 1": Delete failed');
    });

    it("confirmDeleteMultiple uses deleteMultiple when provided", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [
        createTestItem("item-1", "Item 1"),
        createTestItem("item-2", "Item 2"),
      ];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          deleteMultiple: ops.deleteMultiple,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      // Select items
      act(() => {
        result.current.pageState.toggleSelection("item-1", true);
        result.current.pageState.toggleSelection("item-2", true);
      });

      // Verify selection
      expect(result.current.pageState.selectedIds.size).toBe(2);

      // Confirm delete multiple (populate deleteMultipleIds from selectedIds)
      act(() => {
        result.current.pageState.confirmDeleteMultiple();
      });

      // Verify deleteMultipleIds is populated
      expect(result.current.pageState.deleteMultipleIds).toHaveLength(2);

      await act(async () => {
        await result.current.actions.confirmDeleteMultiple();
      });

      expect(ops.deleteMultiple).toHaveBeenCalledWith(["item-1", "item-2"]);
      expect(ops.deleteItem).not.toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith("Deleted 2 items");
    });

    it("confirmDeleteMultiple falls back to sequential deletion without deleteMultiple", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [
        createTestItem("item-1", "Item 1"),
        createTestItem("item-2", "Item 2"),
      ];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          // deleteMultiple not provided
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      // Select items
      act(() => {
        result.current.pageState.toggleSelection("item-1", true);
        result.current.pageState.toggleSelection("item-2", true);
      });

      // Confirm delete multiple
      act(() => {
        result.current.pageState.confirmDeleteMultiple();
      });

      // Verify deleteMultipleIds is populated
      expect(result.current.pageState.deleteMultipleIds).toHaveLength(2);

      await act(async () => {
        await result.current.actions.confirmDeleteMultiple();
      });

      expect(ops.deleteItem).toHaveBeenCalledTimes(2);
      expect(toast.success).toHaveBeenCalledWith("Deleted 2 items");
    });
  });

  describe("rename handlers", () => {
    it("handleRename starts rename with item name", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Test Item")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.actions.handleRename("item-1");
      });

      expect(result.current.pageState.renameId).toBe("item-1");
      expect(result.current.pageState.renameName).toBe("Test Item");
    });

    it("confirmRename calls renameItem and shows success toast", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Test Item")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.pageState.startRename("item-1", "Test Item");
        result.current.pageState.setRenameName("New Name");
      });

      await act(async () => {
        await result.current.actions.confirmRename();
      });

      expect(ops.renameItem).toHaveBeenCalledWith("item-1", "New Name");
      expect(toast.success).toHaveBeenCalledWith('Renamed to "New Name"');
      expect(result.current.pageState.renameId).toBeNull();
    });

    it("confirmRename shows error toast on failure", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      ops.renameItem.mockRejectedValue(new Error("Rename failed"));
      const items = [createTestItem("item-1", "Test Item")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.pageState.startRename("item-1", "Test Item");
        result.current.pageState.setRenameName("New Name");
      });

      await act(async () => {
        await result.current.actions.confirmRename();
      });

      expect(toast.error).toHaveBeenCalledWith('Could not rename "Test Item": Rename failed');
    });
  });

  describe("metadata handlers", () => {
    it("handleEditMetadata sets editMetadataId in pageState", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.actions.handleEditMetadata("item-1");
      });

      expect(result.current.pageState.editMetadataId).toBe("item-1");
    });

    it("handleSaveMetadata calls updateMetadata and shows success toast", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.pageState.setEditMetadataId("item-1");
      });

      const newMetadata: TestMetadata = { name: "New Name", description: "New description" };

      await act(async () => {
        await result.current.actions.handleSaveMetadata(newMetadata);
      });

      expect(ops.updateMetadata).toHaveBeenCalledWith("item-1", newMetadata);
      expect(toast.success).toHaveBeenCalledWith("Metadata updated");
      expect(result.current.pageState.editMetadataId).toBeNull();
    });
  });

  describe("toggle pinned handler", () => {
    it("handleTogglePinned calls togglePinned", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      await act(async () => {
        await result.current.actions.handleTogglePinned("item-1");
      });

      expect(ops.togglePinned).toHaveBeenCalledWith("item-1");
    });

    it("handleTogglePinned shows error toast on failure", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      ops.togglePinned.mockRejectedValue(new Error("Toggle failed"));
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      await act(async () => {
        await result.current.actions.handleTogglePinned("item-1");
      });

      // Nothing here says whether it is pinned, so neither word is claimed.
      expect(toast.error).toHaveBeenCalledWith('Could not pin or unpin "Item 1": Toggle failed');
    });
  });

  describe("selection handlers", () => {
    it("handleSelect toggles selection in pageState", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.actions.handleSelect("item-1", true);
      });

      expect(result.current.pageState.selectedIds.has("item-1")).toBe(true);

      act(() => {
        result.current.actions.handleSelect("item-1", false);
      });

      expect(result.current.pageState.selectedIds.has("item-1")).toBe(false);
    });

    it("handleSelectAll selects all provided ids", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [
        createTestItem("item-1", "Item 1"),
        createTestItem("item-2", "Item 2"),
      ];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.actions.handleSelectAll(["item-1", "item-2"]);
      });

      expect(result.current.pageState.selectedIds.size).toBe(2);
      expect(result.current.pageState.selectedIds.has("item-1")).toBe(true);
      expect(result.current.pageState.selectedIds.has("item-2")).toBe(true);
    });

    it("handleCancelSelection exits selection mode", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.pageState.enterSelectionMode();
        result.current.pageState.toggleSelection("item-1", true);
      });

      expect(result.current.pageState.selectionMode).toBe(true);
      expect(result.current.pageState.selectedIds.size).toBe(1);

      act(() => {
        result.current.actions.handleCancelSelection();
      });

      expect(result.current.pageState.selectionMode).toBe(false);
      expect(result.current.pageState.selectedIds.size).toBe(0);
    });

    it("handleEnterSelectionMode enters selection mode", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      expect(result.current.pageState.selectionMode).toBe(false);

      act(() => {
        result.current.actions.handleEnterSelectionMode();
      });

      expect(result.current.pageState.selectionMode).toBe(true);
    });

    it("handleDeleteSelected confirms delete multiple", () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [
        createTestItem("item-1", "Item 1"),
        createTestItem("item-2", "Item 2"),
      ];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.pageState.toggleSelection("item-1", true);
        result.current.pageState.toggleSelection("item-2", true);
      });

      act(() => {
        result.current.actions.handleDeleteSelected();
      });

      expect(result.current.pageState.deleteMultipleIds).toHaveLength(2);
    });
  });

  describe("custom item labels", () => {
    it("uses singular label for single item messages", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1")];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "character set",
        });
        return { pageState, actions };
      });

      act(() => {
        result.current.pageState.setDeleteId("item-1");
      });

      await act(async () => {
        await result.current.actions.confirmDelete();
      });

      expect(toast.success).toHaveBeenCalledWith('Deleted "Item 1"');
    });

    it("uses custom plural label for multiple items", async () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [
        createTestItem("item-1", "Item 1"),
        createTestItem("item-2", "Item 2"),
      ];

      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "document",
          itemLabelPlural: "documents",
        });
        return { pageState, actions };
      });

      // Select items
      act(() => {
        result.current.pageState.toggleSelection("item-1", true);
        result.current.pageState.toggleSelection("item-2", true);
      });

      // Confirm delete multiple
      act(() => {
        result.current.pageState.confirmDeleteMultiple();
      });

      // Verify deleteMultipleIds is populated
      expect(result.current.pageState.deleteMultipleIds).toHaveLength(2);

      await act(async () => {
        await result.current.actions.confirmDeleteMultiple();
      });

      expect(toast.success).toHaveBeenCalledWith("Deleted 2 documents");
    });
  });

  /*
   * A file can be locked in Files, and the file system then refuses to
   * rename or delete it. The library knew nothing of the lock: it asked
   * "Delete?", and failed after the answer; and of several selected it
   * deleted the ones before the locked one and stopped there.
   */
  describe("an item that is locked in Files", () => {
    interface LockableItem extends TestItem {
      isLocked?: boolean;
    }
    const mount = () => {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items: LockableItem[] = [createTestItem("a", "Alpha"), { ...createTestItem("b", "Board"), isLocked: true }, createTestItem("c", "Gamma")];
      const { result } = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<LockableItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          isItemLocked: (item) => item.isLocked === true,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "item",
        });
        return { pageState, actions };
      });
      return { result, toast, ops };
    };

    it("is not asked about: Delete says it is locked and opens no dialog", () => {
      const { result, toast } = mount();

      act(() => result.current.actions.handleDelete("b"));

      expect(result.current.pageState.deleteId).toBeNull();
      expect(toast.error).toHaveBeenCalledWith('"Board" is locked. Unlock it in Files first.');
    });

    it("is not renamed: Rename says it is locked and opens no dialog", () => {
      const { result, toast } = mount();

      act(() => result.current.actions.handleRename("b"));

      expect(result.current.pageState.renameId).toBeNull();
      expect(toast.error).toHaveBeenCalledWith('"Board" is locked. Unlock it in Files first.');
    });

    it("stops a deletion of several before any of them is deleted", async () => {
      const { result, toast, ops } = mount();
      act(() => result.current.actions.handleEnterSelectionMode());
      for (const id of ["a", "b", "c"]) act(() => result.current.actions.handleSelect(id, true));

      act(() => result.current.actions.handleDeleteSelected());

      expect(result.current.pageState.deleteMultipleIds).toEqual([]);
      expect(toast.error).toHaveBeenCalledWith('"Board" is locked. Unlock it in Files first.');
      expect(ops.deleteItem).not.toHaveBeenCalled();
    });

    it("leaves the others as they were: one that is not locked is asked about as before", () => {
      const { result, toast } = mount();

      act(() => result.current.actions.handleDelete("a"));
      act(() => result.current.actions.handleRename("c"));

      expect(result.current.pageState.deleteId).toBe("a");
      expect(result.current.pageState.renameId).toBe("c");
      expect(toast.error).not.toHaveBeenCalled();
    });
  });

  /*
   * What the three library pages each wrote out for themselves: Duplicate with
   * its two toasts, "select all" less the items that cannot be selected, and
   * the binary library's own copy of the metadata save.
   */
  describe("what the library pages restated", () => {
    type Options = Partial<Parameters<typeof useLibraryItemActions<TestItem, TestMetadata>>[0]>;

    function mount(overrides: Options = {}) {
      const toast = createMockToast();
      const ops = createMockOperations();
      const items = [createTestItem("item-1", "Item 1"), createTestItem("built-in", "Built-in"), createTestItem("item-2", "Item 2")];
      const hook = renderHook(() => {
        const pageState = useLibraryPageState();
        const actions = useLibraryItemActions<TestItem, TestMetadata>({
          pageState,
          toast,
          items,
          getItemId: (item) => item.metadata.id,
          getItemName: (item) => item.metadata.name,
          deleteItem: ops.deleteItem,
          renameItem: ops.renameItem,
          updateMetadata: ops.updateMetadata,
          togglePinned: ops.togglePinned,
          itemLabel: "character set",
          ...overrides,
        });
        return { pageState, actions };
      });
      return { ...hook, toast, ops, items };
    }

    describe("duplicate", () => {
      it("copies the item, says so, and hands over the copy's id", async () => {
        const duplicateItem = jest.fn().mockResolvedValue("copy-1");
        const onDuplicated = jest.fn();
        const { result, toast } = mount({ duplicateItem, onDuplicated });

        await act(async () => {
          await result.current.actions.handleDuplicate("item-1");
        });

        expect(duplicateItem).toHaveBeenCalledWith("item-1");
        expect(toast.success).toHaveBeenCalledWith('Duplicated "Item 1"');
        expect(onDuplicated).toHaveBeenCalledWith("copy-1");
      });

      it("says nothing when the item to copy is no longer there", async () => {
        const onDuplicated = jest.fn();
        const { result, toast } = mount({ duplicateItem: jest.fn().mockResolvedValue(null), onDuplicated });

        await act(async () => {
          await result.current.actions.handleDuplicate("gone");
        });

        expect(toast.success).not.toHaveBeenCalled();
        expect(toast.error).not.toHaveBeenCalled();
        expect(onDuplicated).not.toHaveBeenCalled();
      });

      it("says the copy failed, and goes nowhere", async () => {
        const logged = jest.spyOn(console, "error").mockImplementation(() => {});
        const onDuplicated = jest.fn();
        const { result, toast } = mount({ duplicateItem: jest.fn().mockRejectedValue(new Error("quota")), onDuplicated });

        await act(async () => {
          await result.current.actions.handleDuplicate("item-1");
        });

        expect(toast.error).toHaveBeenCalledWith('Could not duplicate "Item 1": quota');
        expect(toast.success).not.toHaveBeenCalled();
        expect(onDuplicated).not.toHaveBeenCalled();
        logged.mockRestore();
      });
    });

    describe("selecting everything on show", () => {
      it("selects the items given, less those that cannot be selected", () => {
        const { result, items } = mount({ isSelectable: (item) => item.metadata.id !== "built-in" });

        act(() => result.current.actions.handleSelectVisible(items));

        expect([...result.current.pageState.selectedIds].sort()).toEqual(["item-1", "item-2"]);
      });

      it("selects all of them where nothing is said about which can be", () => {
        const { result, items } = mount();

        act(() => result.current.actions.handleSelectVisible(items.slice(0, 2)));

        expect([...result.current.pageState.selectedIds].sort()).toEqual(["built-in", "item-1"]);
      });
    });

    describe("saving metadata", () => {
      it("says it is saving for as long as the write takes", async () => {
        let land!: () => void;
        const updateMetadata = jest.fn(() => new Promise<void>((resolve) => (land = resolve)));
        const { result } = mount({ updateMetadata });
        act(() => result.current.actions.handleEditMetadata("item-1"));
        expect(result.current.actions.isSavingMetadata).toBe(false);

        let saving!: Promise<void>;
        act(() => {
          saving = result.current.actions.handleSaveMetadata({ name: "Renamed" });
        });
        expect(result.current.actions.isSavingMetadata).toBe(true);

        await act(async () => {
          land();
          await saving;
        });
        expect(result.current.actions.isSavingMetadata).toBe(false);
        expect(result.current.pageState.editMetadataId).toBeNull();
      });

      it("stops saying so when the write fails, and leaves the dialog open", async () => {
        const logged = jest.spyOn(console, "error").mockImplementation(() => {});
        const { result, toast } = mount({ updateMetadata: jest.fn().mockRejectedValue(new Error("quota")) });
        act(() => result.current.actions.handleEditMetadata("item-1"));

        await act(async () => {
          await result.current.actions.handleSaveMetadata({ name: "Renamed" });
        });

        expect(result.current.actions.isSavingMetadata).toBe(false);
        expect(result.current.pageState.editMetadataId).toBe("item-1");
        expect(toast.error).toHaveBeenCalledWith('Could not update the metadata of "Item 1": quota');
        logged.mockRestore();
      });

      it("uses a page's own words for the two outcomes where it gives them", async () => {
        const logged = jest.spyOn(console, "error").mockImplementation(() => {});
        const messages = { metadataSaved: "Document updated", metadataAction: (name: string) => `update "${name}"` };
        const saved = mount({ messages });
        act(() => saved.result.current.actions.handleEditMetadata("item-1"));
        await act(async () => {
          await saved.result.current.actions.handleSaveMetadata({ name: "Renamed" });
        });
        expect(saved.toast.success).toHaveBeenCalledWith("Document updated");

        const failed = mount({ messages, updateMetadata: jest.fn().mockRejectedValue(new Error("quota")) });
        act(() => failed.result.current.actions.handleEditMetadata("item-1"));
        await act(async () => {
          await failed.result.current.actions.handleSaveMetadata({ name: "Renamed" });
        });
        expect(failed.toast.error).toHaveBeenCalledWith('Could not update "Item 1": quota');
        logged.mockRestore();
      });
    });

    /*
     * "Failed to delete character set" left the reason in the console: that
     * the file is locked, that storage is full. The toast says it, as Files
     * says it, after what could not be done and to which item.
     */
    describe("why something could not be done", () => {
      let logged: jest.SpyInstance;
      beforeEach(() => {
        logged = jest.spyOn(console, "error").mockImplementation(() => {});
      });
      afterEach(() => logged.mockRestore());

      const locked = new VfsError("LOCKED", '"Item 1.charrom.json" is locked.', "/Character ROMs/Item 1.charrom.json");

      /** Select these items and ask to delete them, as the selection bar's Delete does. */
      function choose(result: ReturnType<typeof mount>["result"], ids: string[]) {
        act(() => result.current.actions.handleEnterSelectionMode());
        for (const id of ids) act(() => result.current.actions.handleSelect(id, true));
        act(() => result.current.actions.handleDeleteSelected());
      }

      it("says a locked file is locked, and what to do about it", async () => {
        const { result, toast } = mount({ deleteItem: jest.fn().mockRejectedValue(locked) });
        act(() => result.current.pageState.setDeleteId("item-1"));

        await act(async () => {
          await result.current.actions.confirmDelete();
        });

        expect(toast.error).toHaveBeenCalledWith(`Could not delete "Item 1": ${describeVfsError(locked, "")}`);
        expect(describeVfsError(locked, "")).toMatch(/is locked\. Unlock it/);
      });

      it("finds the file system's refusal where a tool wrapped it as the cause", async () => {
        const full = new Error("Failed to rename document", { cause: new VfsError("QUOTA_EXCEEDED", "quota") });
        const { result, toast } = mount({ renameItem: jest.fn().mockRejectedValue(full) });
        act(() => {
          result.current.pageState.startRename("item-1", "Item 1");
          result.current.pageState.setRenameName("Other");
        });

        await act(async () => {
          await result.current.actions.confirmRename();
        });

        expect(toast.error).toHaveBeenCalledWith('Could not rename "Item 1": Browser storage is full. Free some space, then try again.');
      });

      it("ends the sentence after the item when the file system gave no reason worth showing", async () => {
        const { result, toast } = mount({ deleteItem: jest.fn().mockRejectedValue(new VfsError("IO", "UnknownError: internal")) });
        act(() => result.current.pageState.setDeleteId("item-1"));

        await act(async () => {
          await result.current.actions.confirmDelete();
        });

        expect(toast.error).toHaveBeenCalledWith('Could not delete "Item 1".');
      });

      it("says how many could not be deleted, and why", async () => {
        const { result, toast } = mount({ deleteMultiple: jest.fn().mockRejectedValue(locked) });
        choose(result, ["item-1", "item-2"]);

        await act(async () => {
          await result.current.actions.confirmDeleteMultiple();
        });

        expect(toast.error).toHaveBeenCalledWith(`Could not delete 2 character sets: ${describeVfsError(locked, "")}`);
      });

      it("names the one item of a selection of one, as deleting it from its card does", async () => {
        const { result, toast } = mount();
        choose(result, ["item-2"]);

        await act(async () => {
          await result.current.actions.confirmDeleteMultiple();
        });

        expect(toast.success).toHaveBeenCalledWith('Deleted "Item 2"');
      });

      /*
       * "Failed to delete:" was all the console had, the same for one item and
       * for a selection: not which library, not which item, and not how far a
       * deletion of several had got.
       */
      it("logs which item of which library an action failed on", async () => {
        const failure = new Error("no");
        const { result } = mount({
          deleteItem: jest.fn().mockRejectedValue(failure),
          renameItem: jest.fn().mockRejectedValue(failure),
          duplicateItem: jest.fn().mockRejectedValue(failure),
          updateMetadata: jest.fn().mockRejectedValue(failure),
          togglePinned: jest.fn().mockRejectedValue(failure),
        });

        act(() => result.current.pageState.setDeleteId("item-1"));
        await act(async () => {
          await result.current.actions.confirmDelete();
        });
        act(() => {
          result.current.pageState.startRename("item-2", "Item 2");
          result.current.pageState.setRenameName("Other");
        });
        await act(async () => {
          await result.current.actions.confirmRename();
          await result.current.actions.handleDuplicate("item-1");
          await result.current.actions.handleTogglePinned("item-2");
        });
        act(() => result.current.actions.handleEditMetadata("item-1"));
        await act(async () => {
          await result.current.actions.handleSaveMetadata({ name: "Renamed" });
        });

        expect(logged.mock.calls).toEqual([
          ['[library] could not delete character set "item-1":', failure],
          ['[library] could not rename character set "item-2":', failure],
          ['[library] could not duplicate character set "item-1":', failure],
          ['[library] could not pin or unpin character set "item-2":', failure],
          ['[library] could not update the metadata of character set "item-1":', failure],
        ]);
      });

      it("logs how far a deletion of several got, where they are deleted one by one", async () => {
        const failure = new Error("no");
        const deleteItem = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(failure);
        const { result } = mount({ deleteItem });
        choose(result, ["item-1", "item-2"]);

        await act(async () => {
          await result.current.actions.confirmDeleteMultiple();
        });

        expect(logged).toHaveBeenCalledWith('[library] could not delete character set "item-2", after 1 of 2 character sets (item-1, item-2):', failure);
      });

      it("logs the ids of a deletion of several done in one call, which has no count to give", async () => {
        const failure = new Error("no");
        const { result } = mount({ deleteMultiple: jest.fn().mockRejectedValue(failure) });
        choose(result, ["item-1", "item-2"]);

        await act(async () => {
          await result.current.actions.confirmDeleteMultiple();
        });

        expect(logged).toHaveBeenCalledWith("[library] could not delete 2 character sets (item-1, item-2):", failure);
      });

      // "Failed to toggle pinned status" named neither what was asked nor of which item.
      it("says pin or unpin, whichever was asked for, and of which item", async () => {
        const failing = { togglePinned: jest.fn().mockRejectedValue(new Error("no")) };
        const pinning = mount({ ...failing, isItemPinned: () => false });
        const unpinning = mount({ ...failing, isItemPinned: () => true });

        await act(async () => {
          await pinning.result.current.actions.handleTogglePinned("item-1");
          await unpinning.result.current.actions.handleTogglePinned("item-2");
        });

        expect(pinning.toast.error).toHaveBeenCalledWith('Could not pin "Item 1": no');
        expect(unpinning.toast.error).toHaveBeenCalledWith('Could not unpin "Item 2": no');
      });
    });
  });
});
