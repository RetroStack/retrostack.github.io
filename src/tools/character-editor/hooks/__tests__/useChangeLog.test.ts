/**
 * useChangeLog Hook Tests (Character Editor Wrapper)
 *
 * Tests wrapper-specific behavior and UI helpers only.
 * Core functionality is tested in @/core/editor/hooks/__tests__/useChangeLog.test.ts
 */
import { renderHook, act } from "@testing-library/react";
import {
  useChangeLog,
  getOperationDisplayName,
  getOperationColor,
  getOperationIcon,
  type ChangeOperationType,
} from "@/tools/character-editor/hooks/useChangeLog";

describe("useChangeLog (Character Editor)", () => {
  describe("wrapper-specific behavior", () => {
    it("uses Character ROM Editor export title by default", () => {
      const { result } = renderHook(() => useChangeLog());

      act(() => {
        result.current.log("edit", "Test operation");
      });

      const text = result.current.exportAsText();

      expect(text).toContain("Character ROM Editor - Change Log");
    });

    it("allows overriding the export title via options", () => {
      const { result } = renderHook(() =>
        useChangeLog({ exportTitle: "Custom Title" })
      );

      act(() => {
        result.current.log("edit", "Test operation");
      });

      const text = result.current.exportAsText();

      expect(text).toContain("Custom Title");
      expect(text).not.toContain("Character ROM Editor");
    });
  });
});

describe("getOperationDisplayName", () => {
  it("returns display name for all operation types", () => {
    const operations: ChangeOperationType[] = [
      "edit",
      "add",
      "delete",
      "transform",
      "resize",
      "import",
      "restore",
      "copy",
      "reorder",
      "batch",
    ];

    const expectedNames: Record<ChangeOperationType, string> = {
      edit: "Edit",
      add: "Add",
      delete: "Delete",
      transform: "Transform",
      resize: "Resize",
      import: "Import",
      restore: "Restore",
      copy: "Copy",
      reorder: "Reorder",
      batch: "Batch",
    };

    for (const op of operations) {
      expect(getOperationDisplayName(op)).toBe(expectedNames[op]);
    }
  });
});

describe("getOperationColor", () => {
  it("returns color class for all operation types", () => {
    const operations: ChangeOperationType[] = [
      "edit",
      "add",
      "delete",
      "transform",
      "resize",
      "import",
      "restore",
      "copy",
      "reorder",
      "batch",
    ];

    for (const op of operations) {
      const color = getOperationColor(op);
      expect(color).toMatch(/^text-/);
    }
  });

  it("returns expected colors for specific operations", () => {
    expect(getOperationColor("edit")).toBe("text-retro-cyan");
    expect(getOperationColor("add")).toBe("text-green-400");
    expect(getOperationColor("delete")).toBe("text-red-400");
    expect(getOperationColor("transform")).toBe("text-retro-pink");
  });
});

describe("getOperationIcon", () => {
  it("returns SVG path for all operation types", () => {
    const operations: ChangeOperationType[] = [
      "edit",
      "add",
      "delete",
      "transform",
      "resize",
      "import",
      "restore",
      "copy",
      "reorder",
      "batch",
    ];

    for (const op of operations) {
      const icon = getOperationIcon(op);
      expect(icon).toBeDefined();
      expect(typeof icon).toBe("string");
      expect(icon.length).toBeGreaterThan(0);
    }
  });
});
