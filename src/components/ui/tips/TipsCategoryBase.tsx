/**
 * Tips Category Base Component
 *
 * Displays an expandable category section with icon, title, description,
 * and nested tips. Supports smooth expand/collapse animation.
 * Used by both character and binary editors.
 *
 * @module components/ui/tips/TipsCategoryBase
 */
"use client";

import type { ReactNode } from "react";
import type { TipCategoryBase, TipBase } from "@/lib/tips/types";
import { TipItemBase } from "./TipItemBase";
import { ChevronDownIcon } from "@/components/ui/icons/UIIcons";

export interface TipsCategoryBaseProps<TIcon extends string = string> {
  /** Category data */
  category: TipCategoryBase<TIcon>;
  /** Whether the category is expanded */
  isExpanded: boolean;
  /** Callback to toggle expansion */
  onToggle: () => void;
  /** Render function for category icon */
  renderIcon: (icon: TIcon) => ReactNode;
  /** Optional custom tip renderer */
  renderTip?: (tip: TipBase) => ReactNode;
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
export function TipsCategoryBase<TIcon extends string = string>({
  category,
  isExpanded,
  onToggle,
  renderIcon,
  renderTip,
}: TipsCategoryBaseProps<TIcon>) {
  return (
    <div className="border border-retro-grid/30 rounded-lg overflow-hidden">
      {/* Header - clickable to toggle */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 p-3 text-left hover:bg-retro-purple/10 transition-colors"
      >
        {/* Category icon */}
        <div className="flex-shrink-0 text-retro-cyan">
          {renderIcon(category.icon)}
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
          {category.tips.map((tip) =>
            renderTip ? (
              <div key={tip.id}>{renderTip(tip)}</div>
            ) : (
              <TipItemBase key={tip.id} tip={tip} />
            )
          )}
        </div>
      </div>
    </div>
  );
}

TipsCategoryBase.displayName = "TipsCategoryBase";
