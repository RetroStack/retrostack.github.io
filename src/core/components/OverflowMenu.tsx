/**
 * Overflow Menu Component
 *
 * A dropdown menu triggered by a three-dot button, commonly used for
 * additional actions that don't fit in the main UI. Features:
 * - Default three-dot trigger or custom trigger element
 * - Support for links and buttons
 * - Danger variant for destructive actions
 * - Left or right alignment
 * - A keyboard's way through it: the focus goes to the first item when it
 *   opens, the arrows, Home and End move over the items that can be done,
 *   Enter and Space act, Escape closes, and the focus goes back to the button
 * - A toggle (`checked`) is a checkbox item that says whether it is on
 * - Click-outside to close
 *
 * @module components/ui/OverflowMenu
 */
"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useDropdown } from "@/core/hooks/useDropdown";
import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";
import type { MenuItemWithAction } from "@/core/components/types";

/**
 * Menu item for overflow menus
 */
export interface OverflowMenuItem extends MenuItemWithAction {
  /** For a toggle: whether it is on. The item is then a checkbox item, and says so. */
  checked?: boolean;
}

/** The items a keyboard can be on: a custom row's own controls are not among them. */
const DOABLE_ITEMS = '[role^="menuitem"]:not(:disabled)';

/**
 * Separator item for overflow menus
 */
export interface OverflowMenuSeparator {
  type: "separator";
  id: string;
}

/**
 * A row that renders its own content instead of the standard icon + label button.
 *
 * Exists so a control that is not a single action — a select, a nested menu, a
 * group of transport buttons — can still be reached once the toolbar collapses
 * it. Without this the only options were to drop such a control from the
 * overflow (losing it entirely on narrow screens) or to keep it permanently
 * visible (overflowing the toolbar). The content brings its own interactive
 * elements, so the row is a passive container rather than a `menuitem`.
 */
export interface OverflowMenuCustom {
  type: "custom";
  id: string;
  content: React.ReactNode;
}

/**
 * Union type for all overflow menu item types
 */
export type OverflowMenuItemOrSeparator = OverflowMenuItem | OverflowMenuSeparator | OverflowMenuCustom;

function isOverflowSeparator(item: OverflowMenuItemOrSeparator): item is OverflowMenuSeparator {
  return "type" in item && item.type === "separator";
}

function isOverflowCustom(item: OverflowMenuItemOrSeparator): item is OverflowMenuCustom {
  return "type" in item && item.type === "custom";
}

interface OverflowMenuProps {
  items: OverflowMenuItemOrSeparator[];
  trigger?: React.ReactNode;
  align?: "left" | "right";
  className?: string;
  label?: string;
  /** The trigger's own classes, in place of the standard button's: for a menu in a row too small for one. */
  triggerClassName?: string;
}

export function OverflowMenu({
  items,
  trigger,
  align = "right",
  className = "",
  label = "More actions",
  triggerClassName = "touch-target flex items-center justify-center p-2 text-gray-400 hover:text-white bg-retro-dark/50 hover:bg-retro-dark rounded-md transition-colors",
}: OverflowMenuProps) {
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // The focus comes into the menu when it opens.
  useEffect(() => {
    if (isOpen) menuRef.current?.querySelector<HTMLElement>(DOABLE_ITEMS)?.focus();
  }, [isOpen]);

  /** Close, and give the focus back to the button: it was on an item that is now gone. */
  const closeToTrigger = () => {
    triggerRef.current?.focus();
    close();
  };

  const handleItemClick = (item: OverflowMenuItem) => {
    if (item.disabled) return;
    // The focus goes back before the item acts: it may open a dialog, which notes what has the focus so as to return it.
    triggerRef.current?.focus();
    item.onClick?.();
    close();
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isOpen) return;
    if (event.key === "Escape") {
      // The menu's own: a dialog around it must not take the key for itself.
      event.preventDefault();
      event.stopPropagation();
      closeToTrigger();
      return;
    }
    // A row that brings its own control (a slider, a select) keeps that control's keys.
    if (!(event.target instanceof HTMLElement) || !event.target.matches(DOABLE_ITEMS)) return;
    const doable = [...(menuRef.current?.querySelectorAll<HTMLElement>(DOABLE_ITEMS) ?? [])];
    const at = doable.indexOf(event.target);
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

  const handleKeyDown = (event: React.KeyboardEvent, item: OverflowMenuItem) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleItemClick(item);
    }
  };

  // Filter out separators to check if there are actual items
  const actionItems = items.filter((item) => !isOverflowSeparator(item));
  if (actionItems.length === 0) return null;

  const renderItem = (item: OverflowMenuItemOrSeparator) => {
    // Render separator
    if (isOverflowSeparator(item)) {
      return (
        <div key={item.id} className="h-px bg-retro-grid/50 my-1 mx-2" role="separator" aria-hidden="true" />
      );
    }

    // Render a control that supplies its own markup
    if (isOverflowCustom(item)) {
      return (
        <div key={item.id} className="px-2 py-1.5">
          {item.content}
        </div>
      );
    }

    const itemClasses = `
      w-full flex items-center gap-3 px-4 py-3 text-sm text-left
      transition-colors touch-target
      ${
        item.disabled
          ? "text-gray-500 cursor-not-allowed"
          : item.variant === "danger"
            ? "text-status-error hover:bg-status-error/15"
            : "text-gray-200 hover:bg-retro-purple/40 hover:text-retro-cyan"
      }
    `;

    if (item.href && !item.disabled) {
      return (
        <Link key={item.id} href={item.href} className={itemClasses} role="menuitem" onClick={closeToTrigger}>
          {item.icon && <span className="w-5 h-5 flex-shrink-0">{item.icon}</span>}
          <span>{item.label}</span>
        </Link>
      );
    }

    return (
      <button
        key={item.id}
        className={itemClasses}
        role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
        aria-checked={item.checked}
        disabled={item.disabled}
        title={item.title}
        onClick={() => handleItemClick(item)}
        onKeyDown={(e) => handleKeyDown(e, item)}
      >
        {item.icon && <span className="w-5 h-5 flex-shrink-0">{item.icon}</span>}
        <span>{item.label}</span>
        {item.checked && <CheckmarkIcon className="w-4 h-4 ml-auto flex-shrink-0" />}
      </button>
    );
  };

  return (
    <div ref={dropdownRef} className={`relative ${className}`} onKeyDown={handleMenuKeyDown}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        onClick={toggle}
        className={triggerClassName}
        aria-label={label}
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        {trigger || (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
          </svg>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className={`absolute top-full mt-2 z-50 min-w-[180px] bg-retro-navy/95 backdrop-blur-md border border-retro-grid/50 rounded-lg py-1 shadow-xl shadow-black/50 ${
            align === "right" ? "right-0" : "left-0"
          }`}
          ref={menuRef}
          role="menu"
          aria-orientation="vertical"
        >
          {items.map(renderItem)}
        </div>
      )}
    </div>
  );
}
