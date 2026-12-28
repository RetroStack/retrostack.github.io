/**
 * Shared Editor Types
 *
 * Type definitions shared across editor layout components.
 * These types support generic undo/redo history, document actions,
 * and other common editor patterns.
 *
 * @module core/lib/editor/types
 */

/**
 * The part of a history entry the timeline UI actually reads.
 *
 * `EditorHistorySlider` only ever touches an entry's label and its position in
 * the array - never the state it carries. Typing the slider on this instead of
 * on `HistoryEntry<T>` lets editors with a different history model share it.
 *
 * The binary editor is the case in point: its entries hold an operation and an
 * occasional snapshot rather than a full state, because storing a copy of a
 * 16 MB ROM per undo step is not viable. It satisfies this shape exactly.
 */
export interface HistoryTimelineEntry {
  /** Human-readable label describing the operation */
  label?: string;
  /** Timestamp when this state was created */
  timestamp: number;
}

/**
 * A single entry in the history timeline
 * Used by EditorHistorySlider and undo/redo systems
 */
export interface HistoryEntry<T> extends HistoryTimelineEntry {
  /** The state snapshot */
  state: T;
}

/**
 * Standard document action identifiers
 * These represent common operations available in editor tools
 */
export type DocumentActionId =
  | "new"
  | "save"
  | "saveAs"
  | "duplicate"
  | "delete"
  | "editMetadata"
  | "notes"
  | "undo"
  | "redo"
  | "reset"
  | "snapshots"
  | "import"
  | "export"
  | "share"
  | "tips"
  | "keyboardShortcuts";

/**
 * Action group identifiers for organizing toolbar items
 */
export type DocumentActionGroup =
  | "document"
  | "edit"
  | "history"
  | "tools"
  | "import-export"
  | "help";

/**
 * Small screen panel configuration (for bottom sheet tabs)
 */
export interface SmallScreenPanelConfig {
  /** Unique identifier for the panel */
  id: string;
  /** Title shown in bottom sheet header */
  title: string;
  /** Icon component for the tab button */
  icon: React.ReactNode;
  /** Panel content */
  content: React.ReactNode;
  /** Active color variant */
  activeColor?: "cyan" | "pink" | "amber";
}

/**
 * Small screen overrides and additions
 * These override the default (large screen) settings when on small screens
 */
export interface EditorSmallScreenOverrides {
  /** Override: show history slider on small screens (default inherits from parent) */
  showHistorySlider?: boolean;
  /** Override: show status bar on small screens (default inherits from parent) */
  showStatusBar?: boolean;
  /** Bottom sheet panels - small screen specific feature */
  panels?: SmallScreenPanelConfig[];
  /**
   * What the header says of the thing being edited, on a row under the
   * document's name. The wide header's `headerInfoSlot` does not reach a small
   * screen by itself: what fits beside a name at 1024 does not at 390, so a
   * page gives the small screen a slot made for it.
   */
  headerInfoSlot?: React.ReactNode;
}

/**
 * Unified responsive configuration for editor layouts
 *
 * Default settings apply to large screens (>= 1024px).
 * Small screen overrides can modify these defaults for screens < 1024px.
 */
export interface EditorResponsiveConfig {
  /** Show history slider (defaults to true on large screens) */
  showHistorySlider?: boolean;
  /** Show status bar (defaults to true on large screens) */
  showStatusBar?: boolean;
  /** Small screen overrides and additions */
  smallScreen?: EditorSmallScreenOverrides;
}
