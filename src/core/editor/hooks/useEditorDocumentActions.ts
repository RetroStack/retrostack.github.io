/**
 * Editor Document Actions Hook
 *
 * Generates toolbar items for standard document operations.
 * Provides a consistent pattern for editor toolbars while allowing
 * customization of icons, handlers, and additional actions per group.
 *
 * @module core/hooks/useEditorDocumentActions
 */
"use client";

import { useMemo, type ReactNode } from "react";
import { formatShortcutHint } from "@/core/hooks/useKeyboardShortcuts";
import type { ToolbarItem, ToolbarAction } from "@/core/components/ResponsiveToolbar";
import type { DocumentActionId, DocumentActionGroup } from "@/core/editor/lib/types";
import {
  DOCUMENT_ACTIONS,
  ACTIONS_BY_GROUP,
  GROUP_ORDER,
} from "@/core/editor/lib/documentActions";

/**
 * Icon overrides for document actions
 */
export type DocumentActionIcons = Partial<Record<DocumentActionId, ReactNode>>;

/**
 * Handler configuration for document actions
 */
export type DocumentActionHandlers = Partial<Record<DocumentActionId, () => void>>;

/**
 * Additional actions to add to specific groups
 */
export type AdditionalActions = Partial<Record<DocumentActionGroup, ToolbarAction[]>>;

/**
 * Options for configuring document actions
 */
export interface UseEditorDocumentActionsOptions {
  /** Document state */
  documentName: string;
  isDirty: boolean;
  isReadOnly?: boolean;
  isSaving?: boolean;

  /** History state */
  canUndo?: boolean;
  canRedo?: boolean;

  /** Feature state */
  snapshotCount?: number;
  hasNotes?: boolean;

  /** Action handlers - only provide handlers for actions you want enabled */
  handlers: DocumentActionHandlers;

  /** Icon overrides - uses defaults from DOCUMENT_ACTIONS if not provided */
  icons?: DocumentActionIcons;

  /** Label overrides (e.g., "Save Set" instead of "Save") */
  labelOverrides?: Partial<Record<DocumentActionId, string>>;

  /** Tooltip overrides */
  tooltipOverrides?: Partial<Record<DocumentActionId, string>>;

  /**
   * Override keyboard shortcut hints for specific actions.
   *
   * The hint in a tooltip has to match what the tool's shortcut handler actually
   * listens for. `DOCUMENT_ACTIONS` carries one default per action, but tools
   * disagree - export is Ctrl+E in the binary editor and E in the character
   * editor - and a tooltip promising the wrong key is worse than no tooltip.
   */
  shortcutOverrides?: Partial<Record<DocumentActionId, string>>;

  /**
   * Override overflow priority for specific actions.
   *
   * `ResponsiveToolbar` collapses items into the overflow menu in priority
   * order, so this decides what disappears first on a narrow screen. Tools
   * reasonably differ about which actions matter most.
   */
  priorityOverrides?: Partial<Record<DocumentActionId, number>>;

  /**
   * Force an action's disabled state.
   *
   * The built-in rules cover the states every editor shares - save when clean or
   * read-only, undo and redo against their stacks, delete on a built-in. Tools
   * have their own beyond that: the binary editor disables duplicate and export
   * when the document is empty, which means nothing in the character editor.
   *
   * `undefined` for an action leaves the built-in rule in place.
   */
  disabledOverrides?: Partial<Record<DocumentActionId, boolean>>;

  /** Actions to hide (won't appear in toolbar) */
  hidden?: DocumentActionId[];

  /**
   * Additional actions to add to each group.
   * These are appended after the standard actions in each group.
   *
   * @example
   * ```tsx
   * additionalActions: {
   *   tools: [
   *     { id: "pencil", label: "Pencil", icon: <PencilIcon />, onClick: selectPencil },
   *     { id: "eraser", label: "Eraser", icon: <EraserIcon />, onClick: selectEraser },
   *   ],
   *   edit: [
   *     { id: "selectAll", label: "Select All", icon: <SelectIcon />, onClick: selectAll },
   *   ],
   * }
   * ```
   */
  additionalActions?: AdditionalActions;

  /** Whether to include separators between groups (default: true) */
  includeSeparators?: boolean;
}

/**
 * Result from useEditorDocumentActions
 */
export interface UseEditorDocumentActionsResult {
  /** Toolbar items ready for ResponsiveToolbar */
  toolbarItems: ToolbarItem[];
}

/**
 * Hook to generate toolbar items for standard document operations.
 * Icons are included in DOCUMENT_ACTIONS and can be overridden via the icons option.
 *
 * @example
 * ```tsx
 * // Minimal usage - only handlers needed
 * const { toolbarItems } = useEditorDocumentActions({
 *   documentName: myDoc.name,
 *   isDirty: editor.isDirty,
 *   canUndo: editor.canUndo,
 *   canRedo: editor.canRedo,
 *   handlers: {
 *     save: handleSave,
 *     undo: editor.undo,
 *     redo: editor.redo,
 *   },
 * });
 *
 * // With additional actions for the tools group
 * const { toolbarItems } = useEditorDocumentActions({
 *   // ...state and handlers
 *   additionalActions: {
 *     tools: [
 *       { id: "pencil", label: "Pencil", icon: <PencilIcon />, onClick: selectPencil },
 *       { id: "brush", label: "Brush", icon: <BrushIcon />, onClick: selectBrush },
 *     ],
 *   },
 * });
 * ```
 */
export function useEditorDocumentActions(
  options: UseEditorDocumentActionsOptions,
): UseEditorDocumentActionsResult {
  const {
    isDirty,
    isReadOnly = false,
    isSaving = false,
    canUndo = false,
    canRedo = false,
    snapshotCount = 0,
    hasNotes = false,
    handlers,
    icons: iconOverrides = {},
    labelOverrides = {},
    tooltipOverrides = {},
    shortcutOverrides = {},
    priorityOverrides = {},
    disabledOverrides = {},
    hidden = [],
    additionalActions = {},
    includeSeparators = true,
  } = options;

  const toolbarItems = useMemo(() => {
    const items: ToolbarItem[] = [];
    const hiddenSet = new Set(hidden);
    let separatorCounter = 0;

    // Process each group in order
    for (let groupIndex = 0; groupIndex < GROUP_ORDER.length; groupIndex++) {
      const group = GROUP_ORDER[groupIndex];
      const groupActions = ACTIONS_BY_GROUP[group];
      const additionalGroupActions = additionalActions[group] || [];

      // Track if this group has any visible items
      let groupHasItems = false;

      // Build standard actions for this group
      for (const actionId of groupActions) {
        // Skip hidden actions
        if (hiddenSet.has(actionId)) continue;

        // Skip actions without handlers
        const handler = handlers[actionId];
        if (!handler) continue;

        const config = DOCUMENT_ACTIONS[actionId];
        const icon = iconOverrides[actionId] ?? config.icon;
        const label = labelOverrides[actionId] ?? config.label;
        const tooltip = tooltipOverrides[actionId] ?? config.tooltip;

        // Build the toolbar action
        const action: ToolbarAction = {
          id: actionId,
          label: getActionLabel(actionId, label, { isSaving, snapshotCount }),
          tooltip: getActionTooltip(actionId, tooltip, { isReadOnly }),
          // An empty-string override suppresses the hint entirely - for
          // actions a tool exposes without binding a key. Hints render in the
          // platform's own vocabulary (Cmd/Option on a Mac).
          shortcut: formatShortcutHint((shortcutOverrides[actionId] ?? config.shortcut) ?? "") || undefined,
          icon,
          onClick: handler,
          disabled:
            disabledOverrides[actionId] ??
            getActionDisabled(actionId, {
              isDirty,
              isReadOnly,
              isSaving,
              canUndo,
              canRedo,
            }),
          active: getActionActive(actionId, {
            isDirty,
            isReadOnly,
            snapshotCount,
            hasNotes,
          }),
          activeVariant: getActionActiveVariant(actionId),
          priority: priorityOverrides[actionId] ?? config.priority,
        };

        items.push(action);
        groupHasItems = true;
      }

      // Add additional actions for this group
      for (const additionalAction of additionalGroupActions) {
        items.push(additionalAction);
        groupHasItems = true;
      }

      // Add separator after group if there are more groups with items
      if (includeSeparators && groupHasItems) {
        const hasMoreItems = GROUP_ORDER.slice(groupIndex + 1).some((nextGroup) => {
          const nextGroupActions = ACTIONS_BY_GROUP[nextGroup];
          const nextAdditionalActions = additionalActions[nextGroup] || [];

          const hasStandardActions = nextGroupActions.some(
            (id) => !hiddenSet.has(id) && handlers[id]
          );
          const hasAdditional = nextAdditionalActions.length > 0;

          return hasStandardActions || hasAdditional;
        });

        if (hasMoreItems) {
          items.push({ type: "separator", id: `sep-${separatorCounter++}` });
        }
      }
    }

    return items;
  }, [
    isDirty,
    isReadOnly,
    isSaving,
    canUndo,
    canRedo,
    snapshotCount,
    hasNotes,
    handlers,
    iconOverrides,
    labelOverrides,
    tooltipOverrides,
    shortcutOverrides,
    priorityOverrides,
    disabledOverrides,
    hidden,
    additionalActions,
    includeSeparators,
  ]);

  return { toolbarItems };
}

// Helper functions for dynamic action properties

function getActionLabel(
  actionId: DocumentActionId,
  baseLabel: string,
  state: { isSaving: boolean; snapshotCount: number },
): string {
  switch (actionId) {
    case "save":
      return state.isSaving ? "Saving..." : baseLabel;
    case "snapshots":
      return state.snapshotCount > 0
        ? `${baseLabel} (${state.snapshotCount})`
        : baseLabel;
    default:
      return baseLabel;
  }
}

function getActionTooltip(
  actionId: DocumentActionId,
  baseTooltip: string,
  state: { isReadOnly: boolean },
): string {
  switch (actionId) {
    case "save":
      return state.isReadOnly
        ? "Cannot save read-only document (use Save As)"
        : baseTooltip;
    default:
      return baseTooltip;
  }
}

function getActionDisabled(
  actionId: DocumentActionId,
  state: {
    isDirty: boolean;
    isReadOnly: boolean;
    isSaving: boolean;
    canUndo: boolean;
    canRedo: boolean;
  },
): boolean {
  switch (actionId) {
    case "save":
      return state.isSaving || !state.isDirty || state.isReadOnly;
    case "delete":
      return state.isReadOnly;
    case "undo":
      return !state.canUndo;
    case "redo":
      return !state.canRedo;
    case "reset":
      return !state.isDirty;
    default:
      return false;
  }
}

function getActionActive(
  actionId: DocumentActionId,
  state: {
    isDirty: boolean;
    isReadOnly: boolean;
    snapshotCount: number;
    hasNotes: boolean;
  },
): boolean {
  switch (actionId) {
    case "save":
      return state.isDirty && !state.isReadOnly;
    case "snapshots":
      return state.snapshotCount > 0;
    case "notes":
      return state.hasNotes;
    default:
      return false;
  }
}

function getActionActiveVariant(
  actionId: DocumentActionId,
): "cyan" | "amber" | undefined {
  switch (actionId) {
    case "snapshots":
    case "notes":
      return "amber";
    default:
      return undefined;
  }
}
