/**
 * Library Card Empty Base Component
 *
 * Generic empty state card for library views.
 * Displays a call to action when no items exist or to add new items.
 *
 * @module core/library/components/LibraryCardEmptyBase
 */
"use client";

import type { LibraryCardEmptyBaseProps } from "@/core/library/lib/types";

/**
 * Base empty state card component for libraries
 *
 * @example
 * ```tsx
 * <LibraryCardEmptyBase
 *   icon={<UploadIcon className="w-6 h-6 text-retro-cyan" />}
 *   title="Add a character set"
 *   subtitle="Import a ROM file or create from scratch"
 *   primaryAction={{
 *     label: "Add",
 *     icon: <PlusIcon className="w-3 h-3" />,
 *     onClick: handleCreate,
 *   }}
 *   secondaryAction={{
 *     label: "Import",
 *     icon: <UploadIcon className="w-3 h-3" />,
 *     onClick: handleImport,
 *   }}
 * />
 * ```
 */
export function LibraryCardEmptyBase({
  primaryAction,
  secondaryAction,
  icon,
  title,
  subtitle,
}: LibraryCardEmptyBaseProps) {
  return (
    <div className="card-retro p-6 flex flex-col items-center justify-center gap-4 border-dashed">
      <div className="w-12 h-12 rounded-full bg-retro-cyan/20 flex items-center justify-center">
        {icon}
      </div>

      <div className="text-center">
        <p className="text-sm text-gray-300">{title}</p>
        <p className="text-xs text-gray-400 mt-1">{subtitle}</p>
      </div>

      <div className="flex gap-2">
        {primaryAction && (
          <button
            onClick={primaryAction.onClick}
            className="px-3 py-1.5 text-xs bg-retro-pink/20 text-retro-pink rounded hover:bg-retro-pink/30 transition-colors flex items-center gap-1"
          >
            {primaryAction.icon}
            {primaryAction.label}
          </button>
        )}
        {secondaryAction && (
          <button
            onClick={secondaryAction.onClick}
            className="px-3 py-1.5 text-xs bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors flex items-center gap-1"
          >
            {secondaryAction.icon}
            {secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  );
}
