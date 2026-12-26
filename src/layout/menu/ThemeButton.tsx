/**
 * Theme Toggle Component
 *
 * A button that switches between the light and dark themes, with a small
 * menu beside it for choosing one outright or matching the system.
 * Features:
 * - Sun icon in dark mode, moon icon in light mode
 * - Tooltip naming the mode in use and the one a click switches to
 * - Light, Dark and Match System in the menu, the one in use checked
 * - Hydration-safe rendering (waits for mount)
 * - Uses useTheme hook for state management
 *
 * @module components/ui/ThemeToggle
 */
"use client";

import { useTheme, type Theme } from "@/core/hooks/useTheme";
import { useDropdown } from "@/core/hooks/useDropdown";
import { Tooltip } from "@/core/components/Tooltip";
import { InvertIcon } from "@/core/components/icons/ActionIcons";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";

export interface ThemeButtonProps {
  className?: string;
  /** The edge of the button the menu hangs from: the one away from the nearest edge of what holds it. Right, as in the header. */
  menuAlign?: "left" | "right";
}

const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match System" },
];

/**
 * Theme toggle button component
 */
export function ThemeButton({ className = "", menuAlign = "right" }: ThemeButtonProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme, mounted } = useTheme();
  const { isOpen: menuOpen, ref: menuRef, toggle: toggleMenu, close: closeMenu } = useDropdown<HTMLDivElement>();

  // Don't render until mounted to avoid hydration mismatch
  if (!mounted) {
    return (
      <button className={`p-2 rounded-lg transition-colors ${className}`} aria-label="Toggle theme" disabled>
        <div className="w-5 h-5" />
      </button>
    );
  }

  const isDark = resolvedTheme === "dark";
  const switchTo = isDark ? "Switch to light mode" : "Switch to dark mode";
  const inUse = theme === "system" ? `Matching the system, which is ${resolvedTheme}` : isDark ? "Dark mode is on" : "Light mode is on";

  return (
    <div ref={menuRef} className="relative flex items-center">
      <Tooltip content={`${inUse}. ${switchTo}.`} position="bottom">
        <button
          onClick={toggleTheme}
          className={`p-2 rounded-lg transition-colors hover:bg-retro-grid/20 ${className}`}
          aria-label={switchTo}
        >
          {isDark ? (
            // Sun icon for dark mode (shows sun to indicate clicking will switch to light)
            <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
              />
            </svg>
          ) : (
            // Moon icon for light mode (shows moon to indicate clicking will switch to dark)
            <InvertIcon className="w-5 h-5 text-retro-cyan" />
          )}
        </button>
      </Tooltip>

      {/* The click above switches between two themes. The third choice, and choosing outright, is here. */}
      <button
        onClick={toggleMenu}
        className="-ml-1 px-1 py-2 rounded-lg text-text-secondary transition-colors hover:bg-retro-grid/20 hover:text-retro-cyan"
        aria-label="Theme options"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
      >
        <ChevronDownIcon className="w-3 h-3" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          aria-label="Theme"
          className={`absolute ${menuAlign === "left" ? "left-0" : "right-0"} top-full z-50 mt-1 min-w-[10rem] rounded-lg border border-retro-grid bg-retro-navy py-1 shadow-lg`}
        >
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.value}
              role="menuitemradio"
              aria-checked={theme === option.value}
              onClick={() => {
                setTheme(option.value);
                closeMenu();
              }}
              className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-sm text-text-secondary transition-colors hover:bg-retro-grid/20 hover:text-retro-cyan"
            >
              {option.label}
              {theme === option.value && <CheckmarkIcon className="w-4 h-4 text-retro-cyan" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
