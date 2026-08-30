/**
 * Where you are, and one click back to anywhere above it
 *
 * @module core/vfs/components/VfsBreadcrumbs
 */

"use client";

import { ChevronRightIcon } from "@/core/components/icons/NavigationIcons";
import { splitPath } from "@/core/vfs/lib/path";

export interface VfsBreadcrumbsProps {
  path: string;
  onNavigate: (path: string) => void;
  /** What the root is called. "Files" in the browser, "All files" in a dialog. */
  rootLabel?: string;
  className?: string;
}

export function VfsBreadcrumbs({
  path,
  onNavigate,
  rootLabel = "Files",
  className = "",
}: VfsBreadcrumbsProps) {
  const segments = splitPath(path);

  return (
    <nav aria-label="Folder path" className={`flex flex-wrap items-center gap-1 ${className}`}>
      <Crumb label={rootLabel} onClick={() => onNavigate("/")} isCurrent={segments.length === 0} />

      {segments.map((segment, depth) => {
        const target = `/${segments.slice(0, depth + 1).join("/")}`;
        return (
          <span key={target} className="flex items-center gap-1">
            <ChevronRightIcon size="sm" className="h-3 w-3 shrink-0 text-gray-600" />
            <Crumb
              label={segment}
              onClick={() => onNavigate(target)}
              isCurrent={depth === segments.length - 1}
            />
          </span>
        );
      })}
    </nav>
  );
}

function Crumb({
  label,
  onClick,
  isCurrent,
}: {
  label: string;
  onClick: () => void;
  isCurrent: boolean;
}) {
  // The current folder is still a button. It is a no-op click, but making it a
  // span would move focus around as the user navigates.
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isCurrent ? "page" : undefined}
      className={`max-w-[12rem] truncate rounded px-1.5 py-0.5 text-sm transition-colors ${
        isCurrent
          ? "text-retro-cyan font-medium"
          : "hover:text-retro-cyan text-gray-400 hover:bg-white/5"
      }`}
    >
      {label}
    </button>
  );
}
