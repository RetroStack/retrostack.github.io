/**
 * Navigation Components
 *
 * Desktop navigation for the site header:
 * - Navigation: Full desktop nav with dropdown menus
 *
 * Reads from NAV_ITEMS in constants.ts for consistent structure.
 *
 * @module components/layout/menu/Navigation
 */
"use client";

import { useState, type FocusEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { NAV_ITEMS } from "@/core/lib/constants";

export function Navigation() {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Keyboard users cannot hover: the dropdown also opens from its chevron
  // button, closes on Escape, and closes when focus leaves the group.
  const handleGroupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && openDropdown !== null) {
      event.preventDefault();
      setOpenDropdown(null);
    }
  };
  const handleGroupBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setOpenDropdown(null);
    }
  };

  // Filter to only show enabled items
  const enabledItems = NAV_ITEMS.filter((item) => item.enabled);

  return (
    <nav className="hidden lg:flex items-center gap-1">
      {enabledItems.map((item) => {
        // Filter children to only show enabled ones
        const enabledChildren = item.children?.filter((child) => child.enabled);
        const hasEnabledChildren = enabledChildren && enabledChildren.length > 0;

        const isOpen = openDropdown === item.label;
        const menuId = `nav-menu-${item.label.toLowerCase().replace(/\s+/g, "-")}`;

        return (
          <div
            key={item.label}
            className="relative"
            onMouseEnter={() => hasEnabledChildren && setOpenDropdown(item.label)}
            onMouseLeave={() => setOpenDropdown(null)}
            onKeyDown={handleGroupKeyDown}
            onBlur={handleGroupBlur}
          >
            <Link
              href={item.href}
              className="px-3 xl:px-4 py-2 font-ui text-xs xl:text-sm uppercase tracking-wider text-gray-300 hover:text-retro-cyan transition-colors duration-200 whitespace-nowrap"
            >
              {item.label}
            </Link>
            {hasEnabledChildren && (
              <button
                type="button"
                className="-ml-2 pr-2 py-2 text-xs text-gray-300 hover:text-retro-cyan transition-colors duration-200"
                aria-label={`${isOpen ? "Close" : "Open"} ${item.label} menu`}
                aria-expanded={isOpen}
                aria-controls={menuId}
                onClick={() => setOpenDropdown(isOpen ? null : item.label)}
              >
                ▼
              </button>
            )}

            {hasEnabledChildren && isOpen && (
              <div id={menuId} className="absolute left-0 top-full pt-2 z-50">
                <div className="glass rounded-md py-2 min-w-[220px] xl:min-w-[260px] shadow-lg shadow-retro-purple/20">
                  {enabledChildren.map((child) => (
                    <Link
                      key={child.href}
                      href={child.href}
                      className="block px-4 py-3 hover:bg-retro-purple/30 transition-colors duration-200 touch-target"
                    >
                      <span className="block font-ui text-sm text-retro-cyan">{child.label}</span>
                      <span className="block text-xs text-gray-400 mt-1">{child.description}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
