/**
 * Snapshots Modal Types
 *
 * Shared types for snapshot management modals across tools.
 *
 * @module core/components/SnapshotsModal/types
 */

import type { ReactNode } from "react";

/**
 * Base snapshot interface that all tool-specific snapshots should extend
 */
export interface SnapshotBase {
  /** Unique identifier */
  id: string;
  /** Display name */
  name: string;
  /** Creation timestamp (ISO string or Date) */
  createdAt: string | Date;
  /** Optional description */
  description?: string;
}

/**
 * Props for the new snapshot form
 */
export interface NewSnapshotFormProps {
  /** Whether form is disabled */
  disabled?: boolean;
  /** Whether at capacity (can't create more) */
  isAtCapacity?: boolean;
  /** Maximum snapshots allowed */
  maxSnapshots?: number;
  /** Callback when form is submitted */
  onSubmit: (name: string, description?: string) => Promise<boolean> | void;
  /** Placeholder for name input */
  namePlaceholder?: string;
  /** Whether to show description field */
  showDescription?: boolean;
  /** Initial name value (useful for generating timestamps) */
  initialName?: string;
}

/**
 * Props for a single snapshot list item
 */
export interface SnapshotListItemProps<T extends SnapshotBase> {
  /** The snapshot to display */
  snapshot: T;
  /** Whether this snapshot is selected */
  isSelected?: boolean;
  /** Whether editing mode is active */
  isEditing?: boolean;
  /** Callback when clicked */
  onClick?: () => void;
  /** Callback when rename is requested */
  onRename?: (newName: string) => void;
  /** Callback when delete is requested */
  onDelete?: () => void;
  /** Callback when restore is requested */
  onRestore?: () => void;
  /** Custom content to render in the item */
  renderInfo?: (snapshot: T) => ReactNode;
  /** Custom actions to render */
  renderActions?: (snapshot: T) => ReactNode;
}

/**
 * Base props for snapshots modal
 */
export interface SnapshotsModalBaseProps<T extends SnapshotBase> {
  /** Whether modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** List of snapshots */
  snapshots: T[];
  /** Whether loading */
  loading?: boolean;
  /** Error message if any */
  error?: string | null;
  /** Whether at capacity */
  isAtCapacity?: boolean;
  /** Maximum snapshots allowed */
  maxSnapshots?: number;
  /** Modal title */
  title?: string;
  /** Modal subtitle/description */
  subtitle?: string;
  /** Modal size */
  size?: "lg" | "xl" | "2xl" | "3xl" | "4xl";
  /** Callback to create snapshot */
  onSave: (name: string, description?: string) => Promise<boolean>;
  /** Callback to delete snapshot */
  onDelete: (snapshotId: string) => Promise<boolean>;
  /** Callback to rename snapshot */
  onRename: (snapshotId: string, newName: string) => Promise<boolean>;
  /** Render custom info for a snapshot */
  renderSnapshotInfo?: (snapshot: T) => ReactNode;
  /** Render custom preview panel */
  renderPreview?: (snapshot: T | null) => ReactNode;
  /** Render custom footer content */
  renderFooter?: () => ReactNode;
}
