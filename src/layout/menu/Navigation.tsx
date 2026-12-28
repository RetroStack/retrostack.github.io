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
import { NAV_ITEMS, TOOL_GROUP_LABELS, TOOL_GROUP_ORDER } from "@/core/lib/constants";
import { groupNavChildren } from "@/core/lib/navGroups";
import { currentPage, useCurrentPage } from "@/layout/menu/hooks/useCurrentPage";

export function Navigation() {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const isCurrent = useCurrentPage();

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

        // Grouped only where a section actually tags its children; every other
        // menu keeps the single narrow column it always had.
        const groups =
          enabledChildren && enabledChildren.some((child) => child.group !== undefined)
            ? groupNavChildren(enabledChildren, TOOL_GROUP_ORDER)
            : null;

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
              {...currentPage(isCurrent(item.href))}
              className={`px-3 xl:px-4 py-2 font-ui text-xs xl:text-sm uppercase tracking-wider hover:text-retro-cyan transition-colors duration-200 whitespace-nowrap ${isCurrent(item.href) ? "text-retro-cyan" : "text-gray-300"}`}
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
              // A grouped panel is far too wide to hang off the left edge: the
              // logo block is flex-1, so the nav sits hard right and there are
              // only ~410px to the viewport edge at 1280.
              <div id={menuId} className={`absolute top-full pt-2 z-50 ${groups ? "right-0" : "left-0"}`}>
                <div
                  className={`glass rounded-md py-3 shadow-lg shadow-retro-purple/20 ${
                    groups
                      ? "w-[min(38rem,calc(100vw-2rem))] max-h-[calc(100vh-var(--header-height)-1rem)] overflow-y-auto"
                      : "min-w-[220px] xl:min-w-[260px] py-2"
                  }`}
                >
                  {/* The columns sit inside the scroller, not on it: a height-limited
                      multi-column box grows sideways, adding columns past its right
                      edge where nothing can reach them, instead of scrolling. */}
                  <div className={groups ? "columns-2 gap-2" : undefined}>
                    {/* Spacing between groups is a bottom margin, never a top one:
                        a top margin on the first group of the second column is
                        trimmed at the column break, which left the two columns
                        starting at different heights. */}
                    {(groups ?? [{ group: null, items: enabledChildren }]).map((section) => (
                      <div key={section.group ?? "all"} className="break-inside-avoid mb-4 last:mb-0">
                        {section.group && (
                          // The violet *text* token, which the light theme darkens;
                          // cyan is the link colour in this panel and unreadable on
                          // the near-white glass light mode paints.
                          <div className="mx-4 mb-1 pb-1 border-b border-retro-violet/30 font-ui text-xs font-semibold uppercase tracking-widest text-retro-violet-text">
                            {TOOL_GROUP_LABELS[section.group]}
                          </div>
                        )}
                        {section.items.map((child) => (
                          <Link
                            key={child.href}
                            href={child.href}
                            {...currentPage(isCurrent(child.href))}
                            className={`block px-4 py-3 rounded-sm hover:bg-retro-violet/20 transition-colors duration-200 touch-target ${isCurrent(child.href) ? "bg-retro-violet/20" : ""}`}
                          >
                            <span className="block font-ui text-sm text-retro-cyan">{child.label}</span>
                            <span className="block text-xs text-gray-400 mt-1">{child.description}</span>
                          </Link>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
