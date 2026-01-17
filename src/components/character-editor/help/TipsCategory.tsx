/**
 * Tips Category Component
 *
 * Displays an expandable category section with icon, title, description,
 * and nested tips. Wrapper around TipsCategoryBase with character
 * editor-specific icon rendering.
 *
 * @module components/character-editor/help/TipsCategory
 */
"use client";

import type { ReactNode } from "react";
import { TipsCategoryBase } from "@/components/ui/tips/TipsCategoryBase";
import type { TipCategory, TipCategoryIcon } from "@/lib/character-editor/tips/types";
import {
  PencilIcon,
  MapIcon,
  TransformIcon,
  LayersIcon,
  KeyboardIcon,
  OverlayIcon,
  SaveIcon,
} from "@/components/ui/icons/OnboardingIcons";
import { UploadIcon } from "@/components/ui/icons/FileIcons";

export interface TipsCategoryProps {
  /** Category data */
  category: TipCategory;
  /** Whether the category is expanded */
  isExpanded: boolean;
  /** Callback to toggle expansion */
  onToggle: () => void;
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
      return <OverlayIcon className={iconClass} />;
    case "save":
      return <SaveIcon className={iconClass} />;
    case "export":
      return <UploadIcon className={iconClass} />;
    default:
      return null;
  }
}

/**
 * Expandable category section component
 */
export function TipsCategory({ category, isExpanded, onToggle }: TipsCategoryProps) {
  return (
    <TipsCategoryBase
      category={category}
      isExpanded={isExpanded}
      onToggle={onToggle}
      renderIcon={renderCategoryIcon}
    />
  );
}

TipsCategory.displayName = "TipsCategory";
