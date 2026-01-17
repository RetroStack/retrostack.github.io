/**
 * Library Card Compact Base Component
 *
 * Generic compact card component for displaying library items in list view or dialogs.
 * Used as a base for tool-specific compact library cards.
 *
 * @module components/ui/library/LibraryCardCompactBase
 */
"use client";

import { CheckmarkIcon, PinIcon, PinOutlineIcon } from "@/components/ui/icons/StatusIcons";
import { DeleteIcon } from "@/components/ui/icons/ActionIcons";
import type { LibraryItemBase, LibraryCardCompactBaseProps } from "./types";

/**
 * Base compact card component for list views and selection dialogs
 *
 * @example
 * ```tsx
 * <LibraryCardCompactBase
 *   item={characterSet}
 *   onClick={handleSelect}
 *   onTogglePinned={handlePin}
 *   onDelete={handleDelete}
 *   renderIcon={(item) => <CharacterPreview {...} />}
 *   renderMetadataLine={(item) => <span>8x8 - 256 chars</span>}
 * />
 * ```
 */
export function LibraryCardCompactBase<T extends LibraryItemBase>({
  item,
  isSelected = false,
  selectionMode = false,
  onSelect,
  onClick,
  onDelete,
  onTogglePinned,
  disableDelete = false,
  renderIcon,
  renderMetadataLine,
  renderTitleExtra,
}: LibraryCardCompactBaseProps<T>) {
  const handleClick = () => {
    if (selectionMode && onSelect) {
      onSelect(!isSelected);
    } else if (onClick) {
      onClick();
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`
        group w-full p-3 rounded border text-left transition-all cursor-pointer
        ${
          isSelected
            ? "border-retro-cyan bg-retro-cyan/10"
            : "border-retro-grid/30 bg-retro-navy/30 hover:border-retro-grid/50"
        }
      `}
    >
      <div className="flex items-center gap-3">
        {/* Selection checkbox or icon/preview */}
        {selectionMode ? (
          <div
            className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
              isSelected
                ? "bg-retro-cyan border-retro-cyan"
                : "border-retro-grid/50 bg-retro-dark/50"
            }`}
          >
            {isSelected && <CheckmarkIcon className="w-3 h-3 text-retro-dark" />}
          </div>
        ) : item.isPinned ? (
          <PinIcon className="w-4 h-4 text-retro-amber flex-shrink-0" />
        ) : (
          renderIcon(item)
        )}

        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-gray-200 truncate flex items-center gap-2">
            {item.name}
            {renderTitleExtra && renderTitleExtra(item)}
          </div>
          <div className="text-[10px] text-gray-500">
            {renderMetadataLine(item)}
          </div>
        </div>

        {/* Action buttons - only show when not in selection mode */}
        {!selectionMode && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {onTogglePinned && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinned();
                }}
                className={`p-1.5 rounded transition-colors ${
                  item.isPinned
                    ? "text-retro-amber hover:text-retro-amber/70"
                    : "text-gray-500 hover:text-retro-amber"
                }`}
                title={item.isPinned ? "Unpin" : "Pin to top"}
              >
                <PinOutlineIcon className="w-4 h-4" filled={item.isPinned} />
              </button>
            )}
            {onDelete && !disableDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1.5 text-gray-500 hover:text-red-400 rounded transition-colors"
                title="Delete"
              >
                <DeleteIcon className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        )}

        {/* Selection indicator in selection mode */}
        {selectionMode && isSelected && (
          <CheckmarkIcon className="w-4 h-4 text-retro-cyan flex-shrink-0" />
        )}
      </div>
    </div>
  );
}
