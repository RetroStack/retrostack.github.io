/**
 * Library Card Base Component
 *
 * Generic card component for displaying library items.
 * Used as a base for tool-specific library cards (character sets, binary documents, etc.)
 *
 * @module core/library/components/LibraryCardBase
 */
"use client";

import { OverflowMenu } from "@/core/components/OverflowMenu";
import { CheckmarkIcon, PinIcon } from "@/core/components/icons/StatusIcons";
import { formatRelativeTime, formatDateWithTime } from "@/core/lib/utils/formatting";
import type { LibraryItemBase, LibraryCardBaseProps } from "@/core/library/lib/types";

/**
 * Base card component for displaying items in a library grid
 *
 * @example
 * ```tsx
 * <LibraryCardBase
 *   item={characterSet}
 *   menuItems={menuItems}
 *   renderPreview={(item) => <CharacterPreview {...} />}
 *   renderFooterBadges={(item) => <SizeBadge config={item.config} />}
 *   onEdit={handleEdit}
 * />
 * ```
 */
export function LibraryCardBase<T extends LibraryItemBase>({
  item,
  isSelected = false,
  selectionMode = false,
  onSelect,
  menuItems,
  menuLabel = "Actions",
  renderPreview,
  renderMetadataLine,
  renderHeaderExtra,
  renderFooterBadges,
  onEdit,
  actionLabel = "Edit",
  showDates = true,
  previewClassName = "bg-black/30",
  nameLines = 1,
}: LibraryCardBaseProps<T>) {
  // Handle card click - only toggle selection in selection mode
  const handleCardClick = () => {
    if (selectionMode && onSelect) {
      onSelect(!isSelected);
    }
  };

  return (
    <div
      onClick={selectionMode ? handleCardClick : undefined}
      className={`card-retro p-4 flex flex-col gap-3 hover-glow-cyan transition-all h-full relative has-[[aria-expanded=true]]:z-50 ${
        item.isPinned ? "ring-1 ring-retro-yellow/50" : ""
      } ${isSelected ? "ring-2 ring-retro-cyan bg-retro-cyan/10" : ""} ${selectionMode ? "cursor-pointer" : ""}`}
    >
      {/* Selection checkbox */}
      {selectionMode && (
        <div className="absolute top-2 left-2 z-10">
          <div
            className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
              isSelected ? "bg-retro-cyan border-retro-cyan" : "border-retro-grid/50 bg-retro-dark/50"
            }`}
          >
            {isSelected && <CheckmarkIcon className="w-3 h-3 text-retro-dark" />}
          </div>
        </div>
      )}

      {/* Header with title and menu */}
      <div className={`flex items-start justify-between gap-2 ${selectionMode ? "ml-6" : ""}`}>
        <div className="flex-1 min-w-0">
          {/* The name in full as the title: a name the card cuts can still be read by pointing at it. */}
          <h3
            title={item.name}
            className={`text-sm font-semibold text-retro-cyan ${nameLines === 2 ? "line-clamp-2 break-words" : "truncate flex items-center gap-1.5"}`}
          >
            {item.isPinned && <PinIcon className={`w-3.5 h-3.5 text-retro-yellow flex-shrink-0 ${nameLines === 2 ? "inline-block mr-1.5 align-[-2px]" : ""}`} />}
            {renderHeaderExtra && renderHeaderExtra(item)}
            {item.name}
          </h3>
          {renderMetadataLine && <div className="text-[10px] text-gray-400 mt-0.5">{renderMetadataLine(item)}</div>}
          {item.description && <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{item.description}</p>}
          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {item.tags.map((tag, index) => (
                <span
                  key={`tag-${index}`}
                  className="px-1.5 py-0.5 bg-retro-amber/15 text-retro-amber-text rounded text-[10px]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex-shrink-0">
          {menuItems.length > 0 && <OverflowMenu items={menuItems} align="right" label={menuLabel} />}
        </div>
      </div>

      {/* Preview area - pushed to bottom along with footer */}
      <div className={`flex justify-center py-2 rounded mt-auto ${previewClassName}`}>{renderPreview(item)}</div>

      {/* Footer with badges, dates, and actions */}
      <div className="flex flex-col gap-2 pt-2 border-t border-retro-grid/30 text-[10px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">{renderFooterBadges(item)}</div>

          {/* Quick action button */}
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="px-2 py-1 text-xs bg-retro-amber/20 text-retro-amber-text rounded transition-all shadow-[0_0_8px_rgba(255,184,0,0.25)] hover:bg-retro-amber hover:text-retro-dark hover:shadow-[0_0_8px_var(--retro-amber),0_0_15px_var(--retro-amber),0_0_30px_var(--retro-amber)]"
            >
              {actionLabel}
            </button>
          )}
        </div>

        {/* Dates */}
        {showDates && (
          <div className="flex items-center justify-between text-gray-400">
            <span title={`Created: ${formatDateWithTime(item.createdAt)}`}>
              <span className="text-[8px] text-gray-600">Created:</span> {formatRelativeTime(item.createdAt)}
            </span>
            <span title={`Modified: ${formatDateWithTime(item.updatedAt)}`}>
              <span className="text-[8px] text-gray-600">Modified:</span> {formatRelativeTime(item.updatedAt)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
