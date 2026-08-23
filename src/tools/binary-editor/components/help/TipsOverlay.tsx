/**
 * Tips Overlay Component
 *
 * Modal overlay displaying categorized tips and tricks for the binary editor.
 * Wrapper around TipsOverlayBase with binary editor-specific content.
 *
 * @module components/binary-editor/help/TipsOverlay
 */
"use client";

import type { ReactNode } from "react";
import { TipsOverlayBase } from "@/core/components/tips/TipsOverlayBase";
import { TIPS_CATEGORIES } from "@/tools/binary-editor/lib/tips/content";
import type { TipCategoryIcon } from "@/tools/binary-editor/lib/tips/types";
import { GridSelectIcon, KeyboardIcon } from "@/core/components/icons/OnboardingIcons";
import { GridViewIcon, SearchIcon } from "@/core/components/icons/ViewIcons";
import { GoToIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkIcon, ClockIcon } from "@/core/components/icons/StatusIcons";
import { UploadIcon, ExportIcon } from "@/core/components/icons/FileIcons";

export interface TipsOverlayProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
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
}

/**
 * Render icon for binary editor tip categories
 */
function renderCategoryIcon(icon: TipCategoryIcon): ReactNode {
  const iconClass = "w-5 h-5";

  switch (icon) {
    case "hex":
      return <GridViewIcon className={iconClass} />;
    case "navigation":
      return <GoToIcon className={iconClass} />;
    case "selection":
      return <GridSelectIcon className={iconClass} />;
    case "search":
      return <SearchIcon className={iconClass} />;
    case "keyboard":
      return <KeyboardIcon className={iconClass} />;
    case "checksum":
      return <CheckmarkIcon className={iconClass} />;
    case "import":
      return <UploadIcon className={iconClass} />;
    case "export":
      return <ExportIcon className={iconClass} />;
    case "history":
      return <ClockIcon className={iconClass} />;
  }
}

/**
 * Tips and tricks overlay for the binary editor
 */
export function TipsOverlay(props: TipsOverlayProps) {
  return <TipsOverlayBase {...props} categories={TIPS_CATEGORIES} renderCategoryIcon={renderCategoryIcon} />;
}
