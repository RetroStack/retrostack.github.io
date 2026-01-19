/**
 * Tests for Document Actions Configuration
 *
 * Tests the standard action configurations, groupings, and ordering
 * used by editor tools across the application.
 */

import { isValidElement } from "react";
import {
  DOCUMENT_ACTIONS,
  ACTIONS_BY_GROUP,
  GROUP_ORDER,
  STANDARD_ACTION_ORDER,
  GROUP_BOUNDARIES,
  type DocumentActionConfig,
} from "../documentActions";
import type { DocumentActionId, DocumentActionGroup } from "../types";

describe("DOCUMENT_ACTIONS", () => {
  // All expected action IDs based on the DocumentActionId type
  const EXPECTED_ACTION_IDS: DocumentActionId[] = [
    "new",
    "save",
    "saveAs",
    "duplicate",
    "delete",
    "editMetadata",
    "notes",
    "undo",
    "redo",
    "reset",
    "snapshots",
    "import",
    "export",
    "share",
    "tips",
    "keyboardShortcuts",
  ];

  describe("completeness", () => {
    it("contains all expected action IDs", () => {
      const actualActionIds = Object.keys(DOCUMENT_ACTIONS);
      expect(actualActionIds).toHaveLength(EXPECTED_ACTION_IDS.length);
      EXPECTED_ACTION_IDS.forEach((actionId) => {
        expect(DOCUMENT_ACTIONS).toHaveProperty(actionId);
      });
    });

    it("has no unexpected action IDs", () => {
      const actualActionIds = Object.keys(DOCUMENT_ACTIONS);
      actualActionIds.forEach((actionId) => {
        expect(EXPECTED_ACTION_IDS).toContain(actionId);
      });
    });
  });

  describe("required fields", () => {
    it.each(EXPECTED_ACTION_IDS)(
      "action %s has all required fields",
      (actionId) => {
        const action = DOCUMENT_ACTIONS[actionId];
        expect(action).toBeDefined();
        expect(action.id).toBe(actionId);
        expect(typeof action.label).toBe("string");
        expect(action.label.length).toBeGreaterThan(0);
        expect(typeof action.tooltip).toBe("string");
        expect(action.tooltip.length).toBeGreaterThan(0);
        expect(action.icon).toBeDefined();
        expect(typeof action.priority).toBe("number");
        expect(typeof action.group).toBe("string");
      }
    );

    it.each(EXPECTED_ACTION_IDS)("action %s has valid priority", (actionId) => {
      const action = DOCUMENT_ACTIONS[actionId];
      expect(action.priority).toBeGreaterThanOrEqual(0);
      expect(action.priority).toBeLessThanOrEqual(3);
    });

    it.each(EXPECTED_ACTION_IDS)(
      "action %s has icon as ReactNode",
      (actionId) => {
        const action = DOCUMENT_ACTIONS[actionId];
        expect(isValidElement(action.icon)).toBe(true);
      }
    );
  });

  describe("document group actions", () => {
    it("new action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.new;
      expect(action.id).toBe("new");
      expect(action.label).toBe("New");
      expect(action.tooltip).toBe("Create a new document");
      expect(action.priority).toBe(3);
      expect(action.group).toBe("document");
      expect(action.shortcut).toBeUndefined();
    });

    it("save action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.save;
      expect(action.id).toBe("save");
      expect(action.label).toBe("Save");
      expect(action.tooltip).toBe("Save document to browser storage");
      expect(action.shortcut).toBe("Ctrl+S");
      expect(action.priority).toBe(3);
      expect(action.group).toBe("document");
    });

    it("saveAs action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.saveAs;
      expect(action.id).toBe("saveAs");
      expect(action.label).toBe("Save As");
      expect(action.shortcut).toBe("Ctrl+Alt+S");
      expect(action.priority).toBe(1);
      expect(action.group).toBe("document");
    });

    it("duplicate action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.duplicate;
      expect(action.id).toBe("duplicate");
      expect(action.label).toBe("Duplicate");
      expect(action.tooltip).toBe("Create a copy of this document");
      expect(action.priority).toBe(1);
      expect(action.group).toBe("document");
    });

    it("delete action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.delete;
      expect(action.id).toBe("delete");
      expect(action.label).toBe("Delete");
      expect(action.tooltip).toBe(
        "Delete this document from browser storage"
      );
      expect(action.priority).toBe(1);
      expect(action.group).toBe("document");
    });
  });

  describe("edit group actions", () => {
    it("editMetadata action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.editMetadata;
      expect(action.id).toBe("editMetadata");
      expect(action.label).toBe("Edit Info");
      expect(action.shortcut).toBe("F2");
      expect(action.priority).toBe(3);
      expect(action.group).toBe("edit");
    });

    it("notes action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.notes;
      expect(action.id).toBe("notes");
      expect(action.label).toBe("Notes");
      expect(action.shortcut).toBe("N");
      expect(action.priority).toBe(1);
      expect(action.group).toBe("edit");
    });
  });

  describe("history group actions", () => {
    it("undo action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.undo;
      expect(action.id).toBe("undo");
      expect(action.label).toBe("Undo");
      expect(action.tooltip).toBe("Undo last change");
      expect(action.shortcut).toBe("Ctrl+Z");
      expect(action.priority).toBe(3);
      expect(action.group).toBe("history");
    });

    it("redo action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.redo;
      expect(action.id).toBe("redo");
      expect(action.label).toBe("Redo");
      expect(action.tooltip).toBe("Redo last undone change");
      expect(action.shortcut).toBe("Ctrl+Y");
      expect(action.priority).toBe(3);
      expect(action.group).toBe("history");
    });

    it("reset action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.reset;
      expect(action.id).toBe("reset");
      expect(action.label).toBe("Reset");
      expect(action.tooltip).toBe("Discard all unsaved changes");
      expect(action.shortcut).toBe("Ctrl+Alt+R");
      expect(action.priority).toBe(2);
      expect(action.group).toBe("history");
    });

    it("snapshots action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.snapshots;
      expect(action.id).toBe("snapshots");
      expect(action.label).toBe("Snapshots");
      expect(action.shortcut).toBe("Ctrl+Shift+S");
      expect(action.priority).toBe(1);
      expect(action.group).toBe("history");
    });
  });

  describe("import-export group actions", () => {
    it("import action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.import;
      expect(action.id).toBe("import");
      expect(action.label).toBe("Import");
      expect(action.tooltip).toBe("Import from file");
      expect(action.priority).toBe(1);
      expect(action.group).toBe("import-export");
    });

    it("export action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.export;
      expect(action.id).toBe("export");
      expect(action.label).toBe("Export");
      expect(action.tooltip).toBe("Export to file");
      expect(action.shortcut).toBe("E");
      expect(action.priority).toBe(1);
      expect(action.group).toBe("import-export");
    });

    it("share action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.share;
      expect(action.id).toBe("share");
      expect(action.label).toBe("Share");
      expect(action.tooltip).toBe("Generate a shareable link");
      expect(action.shortcut).toBe("Ctrl+Shift+E");
      expect(action.priority).toBe(0);
      expect(action.group).toBe("import-export");
    });
  });

  describe("help group actions", () => {
    it("tips action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.tips;
      expect(action.id).toBe("tips");
      expect(action.label).toBe("Tips");
      expect(action.tooltip).toBe("Tips & tricks for using the editor");
      expect(action.priority).toBe(0);
      expect(action.group).toBe("help");
    });

    it("keyboardShortcuts action has correct configuration", () => {
      const action = DOCUMENT_ACTIONS.keyboardShortcuts;
      expect(action.id).toBe("keyboardShortcuts");
      expect(action.label).toBe("Help");
      expect(action.tooltip).toBe("View all keyboard shortcuts and help");
      expect(action.shortcut).toBe("?");
      expect(action.priority).toBe(3);
      expect(action.group).toBe("help");
    });
  });

  describe("shortcuts", () => {
    it("actions with shortcuts have string values", () => {
      const actionsWithShortcuts = Object.values(DOCUMENT_ACTIONS).filter(
        (action) => action.shortcut !== undefined
      );

      actionsWithShortcuts.forEach((action) => {
        expect(typeof action.shortcut).toBe("string");
        expect(action.shortcut!.length).toBeGreaterThan(0);
      });
    });

    it("has expected essential shortcuts", () => {
      expect(DOCUMENT_ACTIONS.save.shortcut).toBe("Ctrl+S");
      expect(DOCUMENT_ACTIONS.undo.shortcut).toBe("Ctrl+Z");
      expect(DOCUMENT_ACTIONS.redo.shortcut).toBe("Ctrl+Y");
    });
  });
});

describe("ACTIONS_BY_GROUP", () => {
  const EXPECTED_GROUPS: DocumentActionGroup[] = [
    "document",
    "edit",
    "history",
    "tools",
    "import-export",
    "help",
  ];

  describe("completeness", () => {
    it("contains all expected group keys", () => {
      const actualGroups = Object.keys(ACTIONS_BY_GROUP);
      expect(actualGroups).toHaveLength(EXPECTED_GROUPS.length);
      EXPECTED_GROUPS.forEach((group) => {
        expect(ACTIONS_BY_GROUP).toHaveProperty(group);
      });
    });

    it("has no unexpected groups", () => {
      const actualGroups = Object.keys(ACTIONS_BY_GROUP);
      actualGroups.forEach((group) => {
        expect(EXPECTED_GROUPS).toContain(group);
      });
    });
  });

  describe("document group", () => {
    it("contains correct actions in order", () => {
      expect(ACTIONS_BY_GROUP.document).toEqual([
        "new",
        "save",
        "saveAs",
        "duplicate",
        "delete",
      ]);
    });

    it("has 5 actions", () => {
      expect(ACTIONS_BY_GROUP.document).toHaveLength(5);
    });
  });

  describe("edit group", () => {
    it("contains correct actions in order", () => {
      expect(ACTIONS_BY_GROUP.edit).toEqual(["editMetadata", "notes"]);
    });

    it("has 2 actions", () => {
      expect(ACTIONS_BY_GROUP.edit).toHaveLength(2);
    });
  });

  describe("history group", () => {
    it("contains undo, redo, reset, and snapshots", () => {
      expect(ACTIONS_BY_GROUP.history).toContain("undo");
      expect(ACTIONS_BY_GROUP.history).toContain("redo");
      expect(ACTIONS_BY_GROUP.history).toContain("reset");
      expect(ACTIONS_BY_GROUP.history).toContain("snapshots");
    });

    it("contains correct actions in order", () => {
      expect(ACTIONS_BY_GROUP.history).toEqual([
        "undo",
        "redo",
        "reset",
        "snapshots",
      ]);
    });

    it("has 4 actions", () => {
      expect(ACTIONS_BY_GROUP.history).toHaveLength(4);
    });
  });

  describe("tools group", () => {
    it("is empty (reserved for editor-specific tools)", () => {
      expect(ACTIONS_BY_GROUP.tools).toEqual([]);
    });

    it("has 0 actions", () => {
      expect(ACTIONS_BY_GROUP.tools).toHaveLength(0);
    });
  });

  describe("import-export group", () => {
    it("contains correct actions in order", () => {
      expect(ACTIONS_BY_GROUP["import-export"]).toEqual([
        "import",
        "export",
        "share",
      ]);
    });

    it("has 3 actions", () => {
      expect(ACTIONS_BY_GROUP["import-export"]).toHaveLength(3);
    });
  });

  describe("help group", () => {
    it("contains correct actions in order", () => {
      expect(ACTIONS_BY_GROUP.help).toEqual(["tips", "keyboardShortcuts"]);
    });

    it("has 2 actions", () => {
      expect(ACTIONS_BY_GROUP.help).toHaveLength(2);
    });
  });

  describe("consistency", () => {
    it("all actions in groups exist in DOCUMENT_ACTIONS", () => {
      Object.values(ACTIONS_BY_GROUP)
        .flat()
        .forEach((actionId) => {
          expect(DOCUMENT_ACTIONS).toHaveProperty(actionId);
        });
    });

    it("each action's group matches its group assignment", () => {
      Object.entries(ACTIONS_BY_GROUP).forEach(([groupName, actionIds]) => {
        actionIds.forEach((actionId) => {
          const action = DOCUMENT_ACTIONS[actionId];
          expect(action.group).toBe(groupName);
        });
      });
    });
  });
});

describe("GROUP_ORDER", () => {
  it("contains all 6 groups", () => {
    expect(GROUP_ORDER).toHaveLength(6);
  });

  it("has correct order", () => {
    expect(GROUP_ORDER).toEqual([
      "document",
      "edit",
      "history",
      "tools",
      "import-export",
      "help",
    ]);
  });

  it("starts with document group", () => {
    expect(GROUP_ORDER[0]).toBe("document");
  });

  it("ends with help group", () => {
    expect(GROUP_ORDER[GROUP_ORDER.length - 1]).toBe("help");
  });

  it("contains all groups from ACTIONS_BY_GROUP", () => {
    const groupsFromActionsByGroup = Object.keys(ACTIONS_BY_GROUP);
    expect(GROUP_ORDER).toHaveLength(groupsFromActionsByGroup.length);
    groupsFromActionsByGroup.forEach((group) => {
      expect(GROUP_ORDER).toContain(group);
    });
  });
});

describe("STANDARD_ACTION_ORDER", () => {
  it("contains all action IDs", () => {
    const allActionIds = Object.keys(DOCUMENT_ACTIONS);
    expect(STANDARD_ACTION_ORDER).toHaveLength(allActionIds.length);
    allActionIds.forEach((actionId) => {
      expect(STANDARD_ACTION_ORDER).toContain(actionId);
    });
  });

  it("has no duplicate action IDs", () => {
    const uniqueIds = new Set(STANDARD_ACTION_ORDER);
    expect(uniqueIds.size).toBe(STANDARD_ACTION_ORDER.length);
  });

  it("actions are in logical group order", () => {
    // Build expected order by concatenating groups in GROUP_ORDER
    const expectedOrder = GROUP_ORDER.flatMap(
      (group) => ACTIONS_BY_GROUP[group]
    );
    expect(STANDARD_ACTION_ORDER).toEqual(expectedOrder);
  });

  it("document actions come first", () => {
    const documentActions = ACTIONS_BY_GROUP.document;
    documentActions.forEach((actionId, index) => {
      expect(STANDARD_ACTION_ORDER[index]).toBe(actionId);
    });
  });

  it("help actions come last", () => {
    const helpActions = ACTIONS_BY_GROUP.help;
    const startIndex = STANDARD_ACTION_ORDER.length - helpActions.length;
    helpActions.forEach((actionId, index) => {
      expect(STANDARD_ACTION_ORDER[startIndex + index]).toBe(actionId);
    });
  });
});

describe("GROUP_BOUNDARIES", () => {
  it("contains expected boundary actions", () => {
    expect(GROUP_BOUNDARIES).toContain("delete");
    expect(GROUP_BOUNDARIES).toContain("notes");
    expect(GROUP_BOUNDARIES).toContain("snapshots");
    expect(GROUP_BOUNDARIES).toContain("share");
  });

  it("has 4 boundaries (no boundary after help group)", () => {
    expect(GROUP_BOUNDARIES).toHaveLength(4);
  });

  it("has correct order matching group order", () => {
    expect(GROUP_BOUNDARIES).toEqual([
      "delete", // End of document group
      "notes", // End of edit group
      "snapshots", // End of history group
      "share", // End of import-export group
    ]);
  });

  it("delete is end of document group", () => {
    expect(GROUP_BOUNDARIES[0]).toBe("delete");
    const documentGroup = ACTIONS_BY_GROUP.document;
    expect(documentGroup[documentGroup.length - 1]).toBe("delete");
  });

  it("notes is end of edit group", () => {
    expect(GROUP_BOUNDARIES[1]).toBe("notes");
    const editGroup = ACTIONS_BY_GROUP.edit;
    expect(editGroup[editGroup.length - 1]).toBe("notes");
  });

  it("snapshots is end of history group", () => {
    expect(GROUP_BOUNDARIES[2]).toBe("snapshots");
    const historyGroup = ACTIONS_BY_GROUP.history;
    expect(historyGroup[historyGroup.length - 1]).toBe("snapshots");
  });

  it("share is end of import-export group", () => {
    expect(GROUP_BOUNDARIES[3]).toBe("share");
    const importExportGroup = ACTIONS_BY_GROUP["import-export"];
    expect(importExportGroup[importExportGroup.length - 1]).toBe("share");
  });

  it("does not include tools group boundary (empty group)", () => {
    // Tools group is empty, so no boundary action exists for it
    expect(ACTIONS_BY_GROUP.tools).toHaveLength(0);
    // Boundary should skip from history to import-export
  });

  it("all boundaries exist in DOCUMENT_ACTIONS", () => {
    GROUP_BOUNDARIES.forEach((actionId) => {
      expect(DOCUMENT_ACTIONS).toHaveProperty(actionId);
    });
  });
});

describe("type safety", () => {
  it("DocumentActionConfig has correct shape", () => {
    const sampleAction: DocumentActionConfig = DOCUMENT_ACTIONS.save;

    // Type checking ensures these properties exist
    expect(sampleAction.id).toBeDefined();
    expect(sampleAction.label).toBeDefined();
    expect(sampleAction.tooltip).toBeDefined();
    expect(sampleAction.icon).toBeDefined();
    expect(sampleAction.priority).toBeDefined();
    expect(sampleAction.group).toBeDefined();
    // shortcut is optional
    expect("shortcut" in sampleAction).toBe(true);
  });
});
