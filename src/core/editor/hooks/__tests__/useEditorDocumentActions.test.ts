/**
 * useEditorDocumentActions Hook Tests
 */
import { renderHook } from "@testing-library/react";
import { useEditorDocumentActions } from "../useEditorDocumentActions";

// Mock icons
const mockIcon = "<svg>icon</svg>";

describe("useEditorDocumentActions", () => {
  const baseOptions = {
    documentName: "Test Document",
    isDirty: false,
    handlers: {},
  };

  it("returns empty array when no handlers provided", () => {
    const { result } = renderHook(() => useEditorDocumentActions(baseOptions));
    expect(result.current.toolbarItems).toEqual([]);
  });

  it("creates toolbar items for provided handlers", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: {
          save: jest.fn(),
          undo: jest.fn(),
        },
      })
    );

    const items = result.current.toolbarItems;
    expect(items.some((i) => "id" in i && i.id === "save")).toBe(true);
    expect(items.some((i) => "id" in i && i.id === "undo")).toBe(true);
  });

  it("excludes items without handlers", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: {
          save: jest.fn(),
          // undo not provided
        },
      })
    );

    const items = result.current.toolbarItems;
    expect(items.some((i) => "id" in i && i.id === "save")).toBe(true);
    expect(items.some((i) => "id" in i && i.id === "undo")).toBe(false);
  });

  it("uses default icons from DOCUMENT_ACTIONS", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: {
          save: jest.fn(),
          undo: jest.fn(),
        },
      })
    );

    const items = result.current.toolbarItems;
    const saveItem = items.find((i) => "id" in i && i.id === "save");
    // Default icons are ReactNode, so just check they exist
    expect(saveItem && "icon" in saveItem ? saveItem.icon : null).not.toBeNull();
  });

  it("allows overriding specific icons", () => {
    const customIcon = "<svg>custom</svg>";
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: {
          save: jest.fn(),
        },
        icons: {
          save: customIcon,
        },
      })
    );

    const saveItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "save"
    );
    expect(saveItem && "icon" in saveItem ? saveItem.icon : null).toBe(customIcon);
  });

  it("disables save when not dirty", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        isDirty: false,
        handlers: { save: jest.fn() },
      })
    );

    const saveItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "save"
    );
    expect(saveItem && "disabled" in saveItem ? saveItem.disabled : false).toBe(
      true
    );
  });

  it("enables save when dirty and not read-only", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        isDirty: true,
        isReadOnly: false,
        handlers: { save: jest.fn() },
      })
    );

    const saveItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "save"
    );
    expect(saveItem && "disabled" in saveItem ? saveItem.disabled : true).toBe(
      false
    );
  });

  it("disables save when read-only", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        isDirty: true,
        isReadOnly: true,
        handlers: { save: jest.fn() },
      })
    );

    const saveItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "save"
    );
    expect(saveItem && "disabled" in saveItem ? saveItem.disabled : false).toBe(
      true
    );
  });

  it("disables undo when canUndo is false", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        canUndo: false,
        handlers: { undo: jest.fn() },
      })
    );

    const undoItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "undo"
    );
    expect(undoItem && "disabled" in undoItem ? undoItem.disabled : false).toBe(
      true
    );
  });

  it("enables undo when canUndo is true", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        canUndo: true,
        handlers: { undo: jest.fn() },
      })
    );

    const undoItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "undo"
    );
    expect(undoItem && "disabled" in undoItem ? undoItem.disabled : true).toBe(
      false
    );
  });

  it("adds separators between groups by default", () => {
    // save, delete are in document group; editMetadata is in edit group
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: {
          save: jest.fn(),
          delete: jest.fn(),
          editMetadata: jest.fn(),
        },
      })
    );

    const separators = result.current.toolbarItems.filter(
      (i) => "type" in i && i.type === "separator"
    );
    expect(separators.length).toBeGreaterThan(0);
  });

  it("excludes separators when includeSeparators is false", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: {
          save: jest.fn(),
          undo: jest.fn(),
        },
        includeSeparators: false,
      })
    );

    const separators = result.current.toolbarItems.filter(
      (i) => "type" in i && i.type === "separator"
    );
    expect(separators.length).toBe(0);
  });

  it("hides specified actions", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: {
          save: jest.fn(),
          undo: jest.fn(),
        },
        hidden: ["save"],
      })
    );

    expect(
      result.current.toolbarItems.some((i) => "id" in i && i.id === "save")
    ).toBe(false);
    expect(
      result.current.toolbarItems.some((i) => "id" in i && i.id === "undo")
    ).toBe(true);
  });

  it("applies label overrides", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: { save: jest.fn() },
        labelOverrides: { save: "Save Document" },
      })
    );

    const saveItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "save"
    );
    expect(saveItem && "label" in saveItem ? saveItem.label : "").toBe(
      "Save Document"
    );
  });

  it("applies tooltip overrides", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        handlers: { save: jest.fn() },
        tooltipOverrides: { save: "Custom save tooltip" },
      })
    );

    const saveItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "save"
    );
    expect(saveItem && "tooltip" in saveItem ? saveItem.tooltip : "").toBe(
      "Custom save tooltip"
    );
  });

  it("shows 'Saving...' label when isSaving is true", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        isSaving: true,
        handlers: { save: jest.fn() },
      })
    );

    const saveItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "save"
    );
    expect(saveItem && "label" in saveItem ? saveItem.label : "").toBe(
      "Saving..."
    );
  });

  it("shows snapshot count in label", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        snapshotCount: 3,
        handlers: { snapshots: jest.fn() },
      })
    );

    const snapshotsItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "snapshots"
    );
    expect(snapshotsItem && "label" in snapshotsItem ? snapshotsItem.label : "").toBe(
      "Snapshots (3)"
    );
  });

  it("marks snapshots as active when snapshotCount > 0", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        snapshotCount: 2,
        handlers: { snapshots: jest.fn() },
      })
    );

    const snapshotsItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "snapshots"
    );
    expect(snapshotsItem && "active" in snapshotsItem ? snapshotsItem.active : false).toBe(
      true
    );
  });

  it("marks notes as active when hasNotes is true", () => {
    const { result } = renderHook(() =>
      useEditorDocumentActions({
        ...baseOptions,
        hasNotes: true,
        handlers: { notes: jest.fn() },
      })
    );

    const notesItem = result.current.toolbarItems.find(
      (i) => "id" in i && i.id === "notes"
    );
    expect(notesItem && "active" in notesItem ? notesItem.active : false).toBe(
      true
    );
  });

  describe("additionalActions", () => {
    it("adds actions to the tools group", () => {
      const toolAction = {
        id: "pencil",
        label: "Pencil",
        icon: mockIcon,
        onClick: jest.fn(),
      };

      const { result } = renderHook(() =>
        useEditorDocumentActions({
          ...baseOptions,
          handlers: { save: jest.fn() },
          additionalActions: {
            tools: [toolAction],
          },
        })
      );

      expect(
        result.current.toolbarItems.some((i) => "id" in i && i.id === "pencil")
      ).toBe(true);
    });

    it("adds multiple actions to the same group", () => {
      const pencilAction = {
        id: "pencil",
        label: "Pencil",
        icon: mockIcon,
        onClick: jest.fn(),
      };
      const brushAction = {
        id: "brush",
        label: "Brush",
        icon: mockIcon,
        onClick: jest.fn(),
      };

      const { result } = renderHook(() =>
        useEditorDocumentActions({
          ...baseOptions,
          handlers: { save: jest.fn() },
          additionalActions: {
            tools: [pencilAction, brushAction],
          },
        })
      );

      expect(
        result.current.toolbarItems.some((i) => "id" in i && i.id === "pencil")
      ).toBe(true);
      expect(
        result.current.toolbarItems.some((i) => "id" in i && i.id === "brush")
      ).toBe(true);
    });

    it("adds actions to different groups", () => {
      const toolAction = {
        id: "pencil",
        label: "Pencil",
        icon: mockIcon,
        onClick: jest.fn(),
      };
      const editAction = {
        id: "selectAll",
        label: "Select All",
        icon: mockIcon,
        onClick: jest.fn(),
      };

      const { result } = renderHook(() =>
        useEditorDocumentActions({
          ...baseOptions,
          handlers: { save: jest.fn() },
          additionalActions: {
            tools: [toolAction],
            edit: [editAction],
          },
        })
      );

      expect(
        result.current.toolbarItems.some((i) => "id" in i && i.id === "pencil")
      ).toBe(true);
      expect(
        result.current.toolbarItems.some((i) => "id" in i && i.id === "selectAll")
      ).toBe(true);
    });

    it("places additional actions after standard actions in their group", () => {
      const toolAction = {
        id: "pencil",
        label: "Pencil",
        icon: mockIcon,
        onClick: jest.fn(),
      };

      const { result } = renderHook(() =>
        useEditorDocumentActions({
          ...baseOptions,
          handlers: {
            undo: jest.fn(),
            redo: jest.fn(),
          },
          additionalActions: {
            history: [toolAction],
          },
          includeSeparators: false,
        })
      );

      const undoIndex = result.current.toolbarItems.findIndex(
        (i) => "id" in i && i.id === "undo"
      );
      const redoIndex = result.current.toolbarItems.findIndex(
        (i) => "id" in i && i.id === "redo"
      );
      const pencilIndex = result.current.toolbarItems.findIndex(
        (i) => "id" in i && i.id === "pencil"
      );

      // pencil should come after undo and redo (end of history group)
      expect(pencilIndex).toBeGreaterThan(undoIndex);
      expect(pencilIndex).toBeGreaterThan(redoIndex);
    });

    it("creates separator before group with only additional actions", () => {
      const toolAction = {
        id: "pencil",
        label: "Pencil",
        icon: mockIcon,
        onClick: jest.fn(),
      };

      const { result } = renderHook(() =>
        useEditorDocumentActions({
          ...baseOptions,
          handlers: { save: jest.fn() },
          additionalActions: {
            tools: [toolAction],
          },
          includeSeparators: true,
        })
      );

      // Should have separator between document group (save) and tools group (pencil)
      const separators = result.current.toolbarItems.filter(
        (i) => "type" in i && i.type === "separator"
      );
      expect(separators.length).toBeGreaterThan(0);
    });
  });
});
