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
 * A single entry in the history timeline
 * Used by EditorHistorySlider and undo/redo systems
 */
export interface HistoryEntry<T> {
  /** The state snapshot */
  state: T;
  /** Human-readable label describing the operation */
  label?: string;
  /** Timestamp when this state was created */
  timestamp: number;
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
 * Touch configuration - applies to all touch-capable devices
 * regardless of screen size (phones, tablets, touch laptops)
 */
export interface EditorTouchConfig {
  /** Enable pinch-to-zoom gesture */
  enablePinchZoom?: boolean;
}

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
}

/**
 * Unified responsive configuration for editor layouts
 *
 * Default settings apply to large screens (>= 1024px).
 * Small screen overrides can modify these defaults for screens < 1024px.
 * Touch config applies to all touch-capable devices regardless of screen size.
 */
export interface EditorResponsiveConfig {
  /** Show history slider (defaults to true on large screens) */
  showHistorySlider?: boolean;
  /** Show status bar (defaults to true on large screens) */
  showStatusBar?: boolean;
  /** Small screen overrides and additions */
  smallScreen?: EditorSmallScreenOverrides;
  /** Touch configuration - applies to all touch-capable devices */
  touch?: EditorTouchConfig;
}
