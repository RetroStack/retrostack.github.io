/**
 * Library Card Compact Base Component
 *
 * Generic compact card component for displaying library items in list view or dialogs.
 * Used as a base for tool-specific compact library cards.
 *
 * @module core/library/components/LibraryCardCompactBase
 */
"use client";

import { CheckmarkIcon, PinIcon, PinOutlineIcon } from "@/core/components/icons/StatusIcons";
import { DeleteIcon } from "@/core/components/icons/ActionIcons";
import { OverflowMenu } from "@/core/components/OverflowMenu";
import type { LibraryItemBase, LibraryCardCompactBaseProps } from "@/core/library/lib/types";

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
  menuItems,
  menuLabel,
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
        {/*
          The row's own button: what Tab reaches, and what Enter or Space opens
          or chooses. The row is not a button itself, because it holds its
          actions, and a button holds no other. A click beside it is the row's
          as before, so this one stops here and is not counted twice.
        */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleClick();
          }}
          aria-pressed={selectionMode ? isSelected : undefined}
          className="flex flex-1 min-w-0 items-center gap-3 text-left rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-retro-cyan focus-visible:outline-offset-2"
        >
          {/* Selection checkbox or icon/preview */}
          {selectionMode ? (
            <div
              className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                isSelected ? "bg-retro-cyan border-retro-cyan" : "border-retro-grid/50 bg-retro-dark/50"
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
            <div className="text-[10px] text-gray-400">{renderMetadataLine(item)}</div>
          </div>
        </button>

        {/*
          Action buttons - only show when not in selection mode. Drawn while a
          pointer is over the row, while the row holds the focus, and always
          where nothing hovers: they were for a pointer's hover alone.
        */}
        {!selectionMode && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
            {onTogglePinned && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinned();
                }}
                className={`p-1.5 rounded transition-colors ${
                  item.isPinned ? "text-retro-amber hover:text-retro-amber/70" : "text-gray-400 hover:text-retro-amber"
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
                className="p-1.5 text-gray-400 hover:text-red-400 rounded transition-colors"
                title="Delete"
              >
                <DeleteIcon className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
            {menuItems && menuItems.length > 0 && (
              // The menu's clicks are its own: none of them opens the row.
              <div onClick={(e) => e.stopPropagation()}>
                <OverflowMenu
                  items={menuItems}
                  align="right"
                  label={menuLabel}
                  triggerClassName="flex items-center justify-center p-1.5 text-gray-400 hover:text-white rounded transition-colors"
                />
              </div>
            )}
          </div>
        )}

        {/* Selection indicator in selection mode */}
        {selectionMode && isSelected && <CheckmarkIcon className="w-4 h-4 text-retro-cyan flex-shrink-0" />}
      </div>
    </div>
  );
}
