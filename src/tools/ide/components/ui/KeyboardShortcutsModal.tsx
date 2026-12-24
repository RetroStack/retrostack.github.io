"use client";

import { KeyboardShortcutsModalBase } from "@/core/components/dialogs/KeyboardShortcutsModalBase";
import { useIsMac } from "@/core/hooks/useKeyboardShortcuts";
import { IDE_SHORTCUTS, shortcutLabel } from "@/tools/ide/lib/shortcuts";

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

/** The sheet's rows: each shortcut with the category it is listed under. */
const ROWS = IDE_SHORTCUTS.flatMap((group) => group.items.map((item) => ({ ...item, group: group.category })));
const CATEGORIES = IDE_SHORTCUTS.map((group) => group.category);

/**
 * The IDE's shortcuts, on the sheet the character and binary editors use. It
 * drew one of its own in its own modal.
 *
 * "?" closes the sheet as it opens it: the page's own key handler toggles it.
 */
export default function KeyboardShortcutsModal({ onClose }: KeyboardShortcutsModalProps) {
  const onMac = useIsMac();
  return (
    <KeyboardShortcutsModalBase
      isOpen
      onClose={onClose}
      shortcuts={ROWS}
      getLabel={(row) => row.action}
      formatKey={(row) => shortcutLabel(row.id, onMac)}
      getGroup={(row) => row.group}
      getGroupLabel={(category) => category}
      groupOrder={CATEGORIES}
      // Wider than the default: the IDE's actions and key chords are long, and wrapped in two columns of the narrower sheet.
      size="lg"
    />
  );
}
