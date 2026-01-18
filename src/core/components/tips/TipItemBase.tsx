/**
 * Tip Item Base Component
 *
 * Displays a single tip with title, description, optional keyboard shortcut,
 * and optional image. Used by both character and binary editors.
 *
 * @module components/ui/tips/TipItemBase
 */
"use client";

import Image from "next/image";
import type { TipBase } from "@/core/lib/tips/types";

export interface TipItemBaseProps {
  /** Tip data */
  tip: TipBase;
}

/**
 * Individual tip display component
 */
export function TipItemBase({ tip }: TipItemBaseProps) {
  return (
    <div className="py-3 px-2 rounded hover:bg-retro-purple/10 transition-colors">
      {/* Title with optional shortcut */}
      <div className="flex items-center gap-2 flex-wrap">
        <h4 className="text-sm font-medium text-white">{tip.title}</h4>
        {tip.shortcut && (
          <kbd className="px-2 py-0.5 text-xs font-mono bg-retro-dark border border-retro-grid/50 rounded text-gray-400">
            {tip.shortcut}
          </kbd>
        )}
      </div>

      {/* Description */}
      <p className="text-sm text-gray-400 mt-1 leading-relaxed">{tip.description}</p>

      {/* Optional image */}
      {tip.image && (
        <div className="mt-3">
          <Image
            src={tip.image}
            alt={tip.imageAlt || tip.title}
            width={400}
            height={200}
            className="rounded border border-retro-grid/30 max-w-full h-auto"
          />
        </div>
      )}
    </div>
  );
}

TipItemBase.displayName = "TipItemBase";
