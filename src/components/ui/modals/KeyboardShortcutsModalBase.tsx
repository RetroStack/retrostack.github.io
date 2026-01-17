/**
 * Keyboard Shortcuts Modal Base
 *
 * Shared base component for displaying keyboard shortcuts help across editors.
 * Provides consistent structure while allowing tool-specific customization.
 *
 * @module components/ui/modals/KeyboardShortcutsModalBase
 */
"use client";

import { memo, useMemo, type ReactNode } from "react";
import { Modal, ModalHeader } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { KeyboardShortcutBase } from "@/hooks/useKeyboardShortcuts";
import { InfoIcon } from "@/components/ui/icons/UIIcons";

/**
 * Base shortcut interface with display properties
 */
export interface DisplayableShortcut extends KeyboardShortcutBase {
  /** Display label for the shortcut */
  label?: string;
  /** Description of what the shortcut does */
  description?: string;
  /** Group/context for categorization */
  group?: string;
}

/**
 * Props for KeyboardShortcutsModalBase
 */
export interface KeyboardShortcutsModalBaseProps<T extends DisplayableShortcut> {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Title for the modal (default: "Keyboard Shortcuts") */
  title?: string;
  /** Shortcuts to display */
  shortcuts: T[];
  /** Function to get display label for a shortcut */
  getLabel: (shortcut: T) => string;
  /** Function to format shortcut key for display */
  formatKey: (shortcut: T) => string;
  /** Function to get group/category from shortcut */
  getGroup: (shortcut: T) => string;
  /** Function to get human-readable group label */
  getGroupLabel?: (group: string) => string;
  /** Order of groups (groups not in this array appear at end) */
  groupOrder?: string[];
  /** Filter function to exclude certain shortcuts */
  filterShortcut?: (shortcut: T) => boolean;
  /** Tip text shown at top (default includes ? shortcut hint) */
  tipText?: ReactNode;
  /** Additional content to show after shortcuts */
  additionalContent?: ReactNode;
  /** Close button label (default: "Got it") */
  closeButtonLabel?: string;
  /** Modal size (default: "md") */
  size?: "sm" | "md" | "lg" | "xl";
  /** Number of columns for shortcuts grid (default: 2) */
  columns?: 1 | 2;
}

/**
 * Shortcut row component
 */
const ShortcutRow = memo(function ShortcutRow({
  label,
  keyString,
}: {
  label: string;
  keyString: string;
}) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-sm text-gray-300">{label}</span>
      <kbd className="px-2 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono text-retro-cyan">
        {keyString}
      </kbd>
    </div>
  );
});

/**
 * Shortcut category section
 */
const CategorySection = memo(function CategorySection({
  group,
  groupLabel,
  shortcuts,
  getLabel,
  formatKey,
}: {
  group: string;
  groupLabel: string;
  shortcuts: DisplayableShortcut[];
  getLabel: (shortcut: DisplayableShortcut) => string;
  formatKey: (shortcut: DisplayableShortcut) => string;
}) {
  return (
    <div>
      <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2 pb-1 border-b border-retro-grid/30">
        {groupLabel}
      </h3>
      <div className="space-y-1">
        {shortcuts.map((shortcut, index) => (
          <ShortcutRow
            key={`${group}-${index}`}
            label={getLabel(shortcut)}
            keyString={formatKey(shortcut)}
          />
        ))}
      </div>
    </div>
  );
});

/**
 * Default group label function (capitalizes first letter)
 */
function defaultGetGroupLabel(group: string): string {
  return group.charAt(0).toUpperCase() + group.slice(1);
}

/**
 * Keyboard Shortcuts Modal Base Component
 *
 * Displays keyboard shortcuts grouped by category/context.
 * Highly customizable to support both character and binary editor patterns.
 */
export function KeyboardShortcutsModalBase<T extends DisplayableShortcut>({
  isOpen,
  onClose,
  title = "Keyboard Shortcuts",
  shortcuts,
  getLabel,
  formatKey,
  getGroup,
  getGroupLabel = defaultGetGroupLabel,
  groupOrder = [],
  filterShortcut,
  tipText,
  additionalContent,
  closeButtonLabel = "Got it",
  size = "md",
  columns = 2,
}: KeyboardShortcutsModalBaseProps<T>) {
  // Group shortcuts by category
  const shortcutsByGroup = useMemo(() => {
    const groups: Record<string, T[]> = {};

    // Filter shortcuts if filter function provided
    const filteredShortcuts = filterShortcut
      ? shortcuts.filter(filterShortcut)
      : shortcuts;

    for (const shortcut of filteredShortcuts) {
      const group = getGroup(shortcut);
      if (!groups[group]) {
        groups[group] = [];
      }
      groups[group].push(shortcut);
    }
    return groups;
  }, [shortcuts, getGroup, filterShortcut]);

  // Sort groups by order
  const sortedGroups = useMemo(() => {
    const allGroups = Object.keys(shortcutsByGroup);
    return allGroups.sort((a, b) => {
      const aIndex = groupOrder.indexOf(a);
      const bIndex = groupOrder.indexOf(b);
      if (aIndex === -1 && bIndex === -1) return a.localeCompare(b);
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
  }, [shortcutsByGroup, groupOrder]);

  // Default tip text
  const defaultTip = (
    <div className="flex items-start gap-2 p-3 bg-retro-cyan/10 border border-retro-cyan/30 rounded-lg">
      <InfoIcon className="w-5 h-5 text-retro-cyan flex-shrink-0 mt-0.5" />
      <div className="text-sm text-gray-300">
        <span className="font-medium text-retro-cyan">Tip:</span> Press{" "}
        <kbd className="px-1.5 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono">
          ?
        </kbd>{" "}
        anytime to show this help.
      </div>
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={size}>
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">{title}</h2>
      </ModalHeader>

      <div className="p-4 space-y-6 max-h-[60vh] overflow-y-auto">
        {/* Tip */}
        {tipText !== null && (tipText || defaultTip)}

        {/* Categories */}
        <div
          className={`grid gap-6 ${columns === 2 ? "sm:grid-cols-2" : ""}`}
        >
          {sortedGroups.map((group) => (
            <CategorySection
              key={group}
              group={group}
              groupLabel={getGroupLabel(group)}
              shortcuts={shortcutsByGroup[group] as DisplayableShortcut[]}
              getLabel={getLabel as (shortcut: DisplayableShortcut) => string}
              formatKey={formatKey as (shortcut: DisplayableShortcut) => string}
            />
          ))}
        </div>

        {/* Additional content */}
        {additionalContent}
      </div>

      {/* Footer */}
      <div className="flex justify-end px-4 py-3 border-t border-retro-grid/30">
        <Button variant="pink" onClick={onClose}>
          {closeButtonLabel}
        </Button>
      </div>
    </Modal>
  );
}

export default KeyboardShortcutsModalBase;
