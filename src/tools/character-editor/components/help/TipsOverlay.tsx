/**
 * Tips Overlay Component
 *
 * Modal overlay displaying categorized tips and tricks for the character editor.
 * Wrapper around TipsOverlayBase with character editor-specific content.
 *
 * @module components/character-editor/help/TipsOverlay
 */
"use client";

import type { ReactNode } from "react";
import { TipsOverlayBase } from "@/core/components/tips/TipsOverlayBase";
import { TIPS_CATEGORIES } from "@/tools/character-editor/lib/tips/content";
import type { TipCategoryIcon } from "@/tools/character-editor/lib/tips/types";
import { MapIcon, TransformIcon, LayersIcon, KeyboardIcon } from "@/core/components/icons/OnboardingIcons";
import { PencilIcon } from "@/core/components/icons/DrawingIcons";
import { TrayDownloadIcon, UploadIcon } from "@/core/components/icons/FileIcons";
import { CompareIcon } from "@/core/components/icons/ViewIcons";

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
 * Render icon for character editor tip categories
 */
function renderCategoryIcon(icon: TipCategoryIcon): ReactNode {
  const iconClass = "w-5 h-5";

  switch (icon) {
    case "pencil":
      return <PencilIcon className={iconClass} />;
    case "navigation":
      return <MapIcon className={iconClass} />;
    case "transform":
      return <TransformIcon className={iconClass} />;
    case "layers":
      return <LayersIcon className={iconClass} />;
    case "keyboard":
      return <KeyboardIcon className={iconClass} />;
    case "overlay":
      return <CompareIcon className={iconClass} />;
    case "save":
      return <TrayDownloadIcon className={iconClass} />;
    case "export":
      return <UploadIcon className={iconClass} />;
    default:
      return null;
  }
}

/**
 * Tips & Tricks overlay modal for character editor
 */
export function TipsOverlay({
  isOpen,
  onClose,
  autoShowEnabled,
  onAutoShowChange,
  expandedCategories,
  onToggleCategory,
  onFirstClose,
}: TipsOverlayProps) {
  return (
    <TipsOverlayBase
      isOpen={isOpen}
      onClose={onClose}
      subtitle="Get the most out of the Character ROM Editor"
      introText="Welcome to the Character ROM Editor! This guide covers all the features and shortcuts to help you create and edit character sets efficiently. Click on any category below to expand it and see detailed tips."
      categories={TIPS_CATEGORIES}
      renderCategoryIcon={renderCategoryIcon}
      autoShowEnabled={autoShowEnabled}
      onAutoShowChange={onAutoShowChange}
      expandedCategories={expandedCategories}
      onToggleCategory={onToggleCategory}
      onFirstClose={onFirstClose}
    />
  );
}

TipsOverlay.displayName = "TipsOverlay";
