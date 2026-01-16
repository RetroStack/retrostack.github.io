/**
 * Tips Category Component
 *
 * Displays an expandable category section with icon, title, description,
 * and nested tips. Supports smooth expand/collapse animation.
 *
 * @module components/character-editor/help/TipsCategory
 */
"use client";

import { TipCategory, TipCategoryIcon } from "@/lib/character-editor/tips/types";
import { TipItem } from "./TipItem";
import { ChevronDownIcon } from "@/components/ui/icons/UIIcons";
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
 * Category icon component
 */
function CategoryIcon({ icon, className = "" }: { icon: TipCategoryIcon; className?: string }) {
  const iconClass = `w-5 h-5 ${className}`;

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
 * Chevron icon for expand/collapse
 */
function ChevronIcon({ isExpanded }: { isExpanded: boolean }) {
  return (
    <ChevronDownIcon
      className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
    />
  );
}

/**
 * Expandable category section component
 */
export function TipsCategory({ category, isExpanded, onToggle }: TipsCategoryProps) {
  return (
    <div className="border border-retro-grid/30 rounded-lg overflow-hidden">
      {/* Header - clickable to toggle */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 p-3 text-left hover:bg-retro-purple/10 transition-colors"
      >
        {/* Category icon */}
        <div className="flex-shrink-0 text-retro-cyan">
          <CategoryIcon icon={category.icon} />
        </div>

        {/* Title and description */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium text-white">{category.title}</h3>
            <span className="text-xs text-gray-500">({category.tips.length} tips)</span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5 truncate">{category.description}</p>
        </div>

        {/* Chevron */}
        <div className="flex-shrink-0 text-gray-400">
          <ChevronIcon isExpanded={isExpanded} />
        </div>
      </button>

      {/* Expandable content */}
      <div
        className={`overflow-hidden transition-all duration-200 ease-in-out ${
          isExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="border-t border-retro-grid/30 px-3 py-2 bg-retro-dark/30">
          {category.tips.map((tip) => (
            <TipItem key={tip.id} tip={tip} />
          ))}
        </div>
      </div>
    </div>
  );
}

TipsCategory.displayName = "TipsCategory";
