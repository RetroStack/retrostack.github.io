/**
 * Character Context Menu
 *
 * A right-click context menu for character actions in the editor.
 * Features:
 * - Positioned at click location with viewport bounds checking
 * - Keyboard shortcut display
 * - Danger variant for destructive actions
 * - Divider support for grouping
 * - Close on Escape or click outside
 * - A menu to a screen reader and a keyboard: the focus goes to its first
 *   item when it opens, the arrows, Home and End move through the items
 *   that can be done, Tab closes it, and the focus goes back to where it
 *   came from
 *
 * Also exports useContextMenu hook for state management.
 *
 * @module components/character-editor/character/CharacterContextMenu
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useOutsideClick } from "@/core/hooks/useOutsideClick";

export interface ContextMenuItem {
  label: string;
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  divider?: boolean;
}

export interface CharacterContextMenuProps {
  /** X position */
  x: number;
  /** Y position */
  y: number;
  /** Menu items */
  items: ContextMenuItem[];
  /** Callback when menu is closed */
  onClose: () => void;
}

/**
 * Context menu component for character actions
 */
export function CharacterContextMenu({
  x,
  y,
  items,
  onClose,
}: CharacterContextMenuProps) {
  // Close on Escape, or on a click or touch outside the menu
  const menuRef = useOutsideClick<HTMLDivElement>(onClose);

  // Adjust position to stay within viewport
  useEffect(() => {
    if (!menuRef.current) return;

    const rect = menuRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Adjust horizontal position
    if (rect.right > viewportWidth - 8) {
      menuRef.current.style.left = `${viewportWidth - rect.width - 8}px`;
    }

    // Adjust vertical position
    if (rect.bottom > viewportHeight - 8) {
      menuRef.current.style.top = `${viewportHeight - rect.height - 8}px`;
    }
  }, [x, y, menuRef]);

  // The focus comes into the menu when it opens, and goes back to where it was when it closes.
  const cameFrom = useRef<Element | null>(null);
  const giveFocusBack = useCallback(() => {
    const from = cameFrom.current;
    cameFrom.current = null;
    if (from instanceof HTMLElement && from.isConnected) from.focus();
  }, []);
  useEffect(() => {
    cameFrom.current = document.activeElement;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    return giveFocusBack;
  }, [menuRef, giveFocusBack]);

  const handleItemClick = useCallback(
    (item: ContextMenuItem) => {
      if (!item.disabled) {
        // Before the item acts: it may open a dialog, which notes what has the focus so as to give it back.
        giveFocusBack();
        item.onClick();
        onClose();
      }
    },
    [onClose, giveFocusBack]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      // A menu is one stop: Tab leaves it, and it does not stay open behind the focus.
      event.preventDefault();
      onClose();
      return;
    }
    const doable = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')];
    if (doable.length === 0) return;
    const at = doable.indexOf(document.activeElement as HTMLElement);
    const to =
      event.key === "ArrowDown" ? (at + 1) % doable.length
      : event.key === "ArrowUp" ? (at - 1 + doable.length) % doable.length
      : event.key === "Home" ? 0
      : event.key === "End" ? doable.length - 1
      : -1;
    if (to === -1) return;
    event.preventDefault();
    doable[to].focus();
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Character actions"
      onKeyDown={handleKeyDown}
      className="fixed z-[100] min-w-[160px] py-1 bg-retro-navy/95 backdrop-blur-sm border border-retro-grid/50 rounded-lg shadow-xl"
      style={{ left: x, top: y }}
    >
      {items.map((item, index) => {
        if (item.divider) {
          return (
            <div
              key={index}
              role="separator"
              className="h-px bg-retro-grid/30 my-1"
            />
          );
        }

        return (
          <button
            key={index}
            role="menuitem"
            onClick={() => handleItemClick(item)}
            disabled={item.disabled}
            className={`
              w-full px-3 py-1.5 text-left text-sm flex items-center justify-between gap-4
              transition-colors
              ${item.disabled
                ? "text-gray-600 cursor-not-allowed"
                : item.danger
                ? "text-red-400 hover:bg-red-500/20"
                : "text-gray-200 hover:bg-retro-cyan/20 hover:text-retro-cyan"
              }
            `}
          >
            <span>{item.label}</span>
            {item.shortcut && (
              <span className="text-[10px] text-gray-400 font-mono">
                {item.shortcut}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Hook for managing context menu state
 */
export function useContextMenu() {
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    index: number;
  } | null>(null);

  const showContextMenu = useCallback((x: number, y: number, index: number) => {
    setContextMenu({ x, y, index });
  }, []);

  const hideContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  return {
    contextMenu,
    showContextMenu,
    hideContextMenu,
  };
}
