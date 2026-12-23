/**
 * Tips Overlay Base Component
 *
 * Modal overlay displaying categorized tips and tricks.
 * Features expandable categories, scrollable content, and auto-show toggle.
 * Used by both character and binary editors.
 *
 * @module components/ui/tips/TipsOverlayBase
 */
"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Modal, ModalHeader, ModalContent, ModalFooter } from "@/core/components/Modal";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { LightbulbIcon } from "@/core/components/icons/ActionIcons";
import type { TipCategoryBase, TipBase } from "@/core/lib/tips/types";
import { TipsCategoryBase } from "./TipsCategoryBase";

export interface TipsOverlayBaseProps<TIcon extends string = string> {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** Title for the overlay */
  title?: string;
  /** Subtitle/description for the overlay */
  subtitle?: string;
  /** Introduction text shown at the top */
  introText?: string;
  /** Categories to display */
  categories: TipCategoryBase<TIcon>[];
  /** Render function for category icons */
  renderCategoryIcon: (icon: TIcon) => ReactNode;
  /** Whether auto-show on startup is enabled */
  autoShowEnabled: boolean;
  /** Callback to toggle auto-show preference */
  onAutoShowChange: (enabled: boolean) => void;
  /** Currently expanded category IDs */
  expandedCategories: string[];
  /** Callback to toggle category expansion */
  onToggleCategory: (categoryId: string) => void;
  /** Callback when overlay is closed for the first time */
  onFirstClose?: () => void;
  /** Optional custom tip renderer */
  renderTip?: (tip: TipBase) => ReactNode;
}

/**
 * Tips & Tricks overlay modal base component
 */
export function TipsOverlayBase<TIcon extends string = string>({
  isOpen,
  onClose,
  title = "Tips & Tricks",
  subtitle,
  introText,
  categories,
  renderCategoryIcon,
  autoShowEnabled,
  onAutoShowChange,
  expandedCategories,
  onToggleCategory,
  onFirstClose,
  renderTip,
}: TipsOverlayBaseProps<TIcon>) {
  // Handle close with first-close callback
  const handleClose = () => {
    onFirstClose?.();
    onClose();
  };

  // Expand first category by default if nothing is expanded - when the overlay
  // opens, and only then. Done whenever nothing was expanded, it opened the
  // first section again as soon as the reader closed the last one.
  const wasOpen = useRef(false);
  useEffect(() => {
    const justOpened = isOpen && !wasOpen.current;
    wasOpen.current = isOpen;
    if (justOpened && expandedCategories.length === 0 && categories.length > 0) {
      // Find the first category with defaultExpanded or use the first category
      const defaultCategory = categories.find((cat) => cat.defaultExpanded) || categories[0];
      onToggleCategory(defaultCategory.id);
    }
  }, [isOpen, expandedCategories.length, categories, onToggleCategory]);

  // Check if a category is expanded
  const isCategoryExpanded = (categoryId: string) => {
    return expandedCategories.includes(categoryId);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="2xl" maxHeight="80vh" ariaLabel="Tips and Tricks">
      {/* Header */}
      <ModalHeader onClose={handleClose} showCloseButton>
        <div className="flex items-center gap-3">
          <div className="text-retro-amber">
            <LightbulbIcon className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-medium text-white">{title}</h2>
            {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
          </div>
        </div>
      </ModalHeader>

      {/* Scrollable content */}
      <ModalContent scrollable className="p-4">
        {/* Introduction */}
        {introText && (
          <div className="mb-4 p-3 bg-retro-dark/50 rounded-lg border border-retro-grid/30">
            <p className="text-sm text-gray-300 leading-relaxed">{introText}</p>
          </div>
        )}

        {/* Categories */}
        <div className="space-y-3">
          {categories.map((category) => (
            <TipsCategoryBase
              key={category.id}
              category={category}
              isExpanded={isCategoryExpanded(category.id)}
              onToggle={() => onToggleCategory(category.id)}
              renderIcon={renderCategoryIcon}
              renderTip={renderTip}
            />
          ))}
        </div>
      </ModalContent>

      {/* Footer with toggle and close button */}
      <ModalFooter className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ToggleSwitch id="tips-auto-show" checked={autoShowEnabled} onChange={onAutoShowChange} />
          <label htmlFor="tips-auto-show" className="text-sm text-gray-400 cursor-pointer">
            Show on startup
          </label>
        </div>
        <button
          onClick={handleClose}
          className="px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
        >
          Close
        </button>
      </ModalFooter>
    </Modal>
  );
}

TipsOverlayBase.displayName = "TipsOverlayBase";
