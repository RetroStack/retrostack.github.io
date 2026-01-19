/**
 * Document Actions Configuration
 *
 * Standard action definitions for editor tools including icons.
 * These provide consistent labels, tooltips, shortcuts, icons, and priorities
 * for common document operations.
 *
 * @module core/lib/editor/documentActions
 */

import type { ReactNode } from "react";
import type { DocumentActionId, DocumentActionGroup } from "@/core/editor/lib/types";

// File operation icons
import {
  NewDocumentIcon,
  SaveIcon,
  SaveAsIcon,
  ImportSetIcon,
  ExportSetIcon,
} from "@/core/components/icons/FileIcons";

// Action icons
import {
  DeleteIcon,
  EditIcon,
  UndoIcon,
  RedoIcon,
  ResetIcon,
  ShareIcon,
  CameraIcon,
  LightbulbIcon,
  DuplicateDocIcon,
} from "@/core/components/icons/ActionIcons";

// Status icons
import { NotesIcon, HelpIcon } from "@/core/components/icons/StatusIcons";

/**
 * Configuration for a standard document action
 */
export interface DocumentActionConfig {
  /** Unique action identifier */
  id: DocumentActionId;
  /** Display label */
  label: string;
  /** Tooltip description */
  tooltip: string;
  /** Default icon (w-4 h-4) */
  icon: ReactNode;
  /** Keyboard shortcut */
  shortcut?: string;
  /** Priority level: 3=essential, 2=important, 1=normal, 0=low */
  priority: number;
  /** Action group for organization and separators */
  group: DocumentActionGroup;
}

/**
 * @internal
 * Standard document action configurations with icons.
 * Provides consistent labels, tooltips, icons, and shortcuts across editors.
 *
 * **Note:** This is an internal implementation detail.
 * Use the `useEditorDocumentActions` hook instead of accessing directly.
 */
export const DOCUMENT_ACTIONS: Record<DocumentActionId, DocumentActionConfig> = {
  // Document group
  new: {
    id: "new",
    label: "New",
    tooltip: "Create a new document",
    icon: <NewDocumentIcon className="w-4 h-4" />,
    priority: 3,
    group: "document",
  },
  save: {
    id: "save",
    label: "Save",
    tooltip: "Save document to browser storage",
    icon: <SaveIcon className="w-4 h-4" />,
    shortcut: "Ctrl+S",
    priority: 3,
    group: "document",
  },
  saveAs: {
    id: "saveAs",
    label: "Save As",
    tooltip: "Save as a new document with a different name",
    icon: <SaveAsIcon className="w-4 h-4" />,
    shortcut: "Ctrl+Alt+S",
    priority: 1,
    group: "document",
  },
  duplicate: {
    id: "duplicate",
    label: "Duplicate",
    tooltip: "Create a copy of this document",
    icon: <DuplicateDocIcon className="w-4 h-4" />,
    priority: 1,
    group: "document",
  },
  delete: {
    id: "delete",
    label: "Delete",
    tooltip: "Delete this document from browser storage",
    icon: <DeleteIcon className="w-4 h-4" />,
    priority: 1,
    group: "document",
  },

  // Edit group
  editMetadata: {
    id: "editMetadata",
    label: "Edit Info",
    tooltip: "Edit document name and description",
    icon: <EditIcon className="w-4 h-4" />,
    shortcut: "F2",
    priority: 3,
    group: "edit",
  },
  notes: {
    id: "notes",
    label: "Notes",
    tooltip: "Add notes and annotations",
    icon: <NotesIcon className="w-4 h-4" />,
    shortcut: "N",
    priority: 1,
    group: "edit",
  },

  // History group
  undo: {
    id: "undo",
    label: "Undo",
    tooltip: "Undo last change",
    icon: <UndoIcon className="w-4 h-4" />,
    shortcut: "Ctrl+Z",
    priority: 3,
    group: "history",
  },
  redo: {
    id: "redo",
    label: "Redo",
    tooltip: "Redo last undone change",
    icon: <RedoIcon className="w-4 h-4" />,
    shortcut: "Ctrl+Y",
    priority: 3,
    group: "history",
  },
  reset: {
    id: "reset",
    label: "Reset",
    tooltip: "Discard all unsaved changes",
    icon: <ResetIcon className="w-4 h-4" />,
    shortcut: "Ctrl+Alt+R",
    priority: 2,
    group: "history",
  },
  snapshots: {
    id: "snapshots",
    label: "Snapshots",
    tooltip: "Save and restore named versions of your work",
    icon: <CameraIcon className="w-4 h-4" />,
    shortcut: "Ctrl+Shift+S",
    priority: 1,
    group: "history",
  },

  // Import/Export group
  import: {
    id: "import",
    label: "Import",
    tooltip: "Import from file",
    icon: <ImportSetIcon className="w-4 h-4" />,
    priority: 1,
    group: "import-export",
  },
  export: {
    id: "export",
    label: "Export",
    tooltip: "Export to file",
    icon: <ExportSetIcon className="w-4 h-4" />,
    shortcut: "E",
    priority: 1,
    group: "import-export",
  },
  share: {
    id: "share",
    label: "Share",
    tooltip: "Generate a shareable link",
    icon: <ShareIcon className="w-4 h-4" />,
    shortcut: "Ctrl+Shift+E",
    priority: 0,
    group: "import-export",
  },

  // Help group
  tips: {
    id: "tips",
    label: "Tips",
    tooltip: "Tips & tricks for using the editor",
    icon: <LightbulbIcon className="w-4 h-4" />,
    priority: 0,
    group: "help",
  },
  keyboardShortcuts: {
    id: "keyboardShortcuts",
    label: "Help",
    tooltip: "View all keyboard shortcuts and help",
    icon: <HelpIcon className="w-4 h-4" />,
    shortcut: "?",
    priority: 3,
    group: "help",
  },
};

/**
 * @internal
 * Get actions ordered by group.
 * Use `useEditorDocumentActions` hook instead of accessing directly.
 */
export const ACTIONS_BY_GROUP: Record<DocumentActionGroup, DocumentActionId[]> = {
  document: ["new", "save", "saveAs", "duplicate", "delete"],
  edit: ["editMetadata", "notes"],
  history: ["undo", "redo", "reset", "snapshots"],
  tools: [], // Reserved for editor-specific tools
  "import-export": ["import", "export", "share"],
  help: ["tips", "keyboardShortcuts"],
};

/**
 * @internal
 * Standard group order for toolbar layout.
 * Use `useEditorDocumentActions` hook instead of accessing directly.
 */
export const GROUP_ORDER: DocumentActionGroup[] = [
  "document",
  "edit",
  "history",
  "tools",
  "import-export",
  "help",
];

/**
 * @internal
 * Get standard action order for toolbar layout.
 * Actions are grouped with separators between groups.
 * Use `useEditorDocumentActions` hook instead of accessing directly.
 */
export const STANDARD_ACTION_ORDER: DocumentActionId[] = [
  // Document operations
  "new",
  "save",
  "saveAs",
  "duplicate",
  "delete",
  // Edit operations
  "editMetadata",
  "notes",
  // History operations
  "undo",
  "redo",
  "reset",
  "snapshots",
  // Import/Export
  "import",
  "export",
  "share",
  // Help
  "tips",
  "keyboardShortcuts",
];

/**
 * @internal
 * Group boundaries for inserting separators.
 * Each group ends with the last action ID in that group.
 * Use `useEditorDocumentActions` hook instead of accessing directly.
 */
export const GROUP_BOUNDARIES: DocumentActionId[] = [
  "delete",       // End of document group
  "notes",        // End of edit group
  "snapshots",    // End of history group
  "share",        // End of import-export group
  // Help group is last, no separator after
];
