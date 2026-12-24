/**
 * A library card's overflow menu
 *
 * Every library card offers the same things in the same order: pin, open,
 * rename, details, export, duplicate, delete. What differs is which of them
 * an item may have done to it, and two labels. Each card says that much and
 * gets its menu here.
 *
 * @module core/library/lib/cardMenu
 */
import type { LibraryCardMenuItem } from "@/core/library/lib/types";

/** What a card can do. An item is offered only for a handler that is given. */
export interface LibraryCardMenuHandlers {
  onTogglePinned?: () => void;
  onEdit?: () => void;
  onRename?: () => void;
  onEditMetadata?: () => void;
  onExport?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
}

export interface LibraryCardMenuOptions {
  isPinned?: boolean;
  /** Whether the item may be pinned. It may, unless told otherwise. */
  canPin?: boolean;
  /** Whether its name and its details may be changed: Rename and Edit Metadata */
  canEditDetails?: boolean;
  canDelete?: boolean;
  handlers: LibraryCardMenuHandlers;
  /** A tool's own word for opening the item ("Open") or copying it ("Duplicate as Binary") */
  labels?: { edit?: string; duplicate?: string };
  /** Items that go straight after the one that opens the item */
  extraAfterEdit?: LibraryCardMenuItem[];
  /** Put on Rename and Delete: an item locked elsewhere keeps both, disabled, with where to unlock it */
  renameAndDelete?: Pick<LibraryCardMenuItem, "disabled" | "title">;
}

export function buildLibraryCardMenu({
  isPinned,
  canPin = true,
  canEditDetails = true,
  canDelete = true,
  handlers,
  labels = {},
  extraAfterEdit = [],
  renameAndDelete = {},
}: LibraryCardMenuOptions): LibraryCardMenuItem[] {
  const { onTogglePinned, onEdit, onRename, onEditMetadata, onExport, onDuplicate, onDelete } = handlers;
  const items: (LibraryCardMenuItem | false | undefined)[] = [
    onTogglePinned && canPin && { id: "pin", label: isPinned ? "Unpin" : "Pin to top", onClick: onTogglePinned },
    onEdit && { id: "edit", label: labels.edit ?? "Edit", onClick: onEdit },
    ...extraAfterEdit,
    onRename && canEditDetails && { id: "rename", label: "Rename", onClick: onRename, ...renameAndDelete },
    onEditMetadata && canEditDetails && { id: "edit-metadata", label: "Edit Metadata", onClick: onEditMetadata },
    onExport && { id: "export", label: "Export", onClick: onExport },
    onDuplicate && { id: "duplicate", label: labels.duplicate ?? "Duplicate", onClick: onDuplicate },
    onDelete && canDelete && { id: "delete", label: "Delete", onClick: onDelete, variant: "danger", ...renameAndDelete },
  ];
  return items.filter((item): item is LibraryCardMenuItem => Boolean(item));
}
