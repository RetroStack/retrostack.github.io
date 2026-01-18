/**
 * Tip Item Component
 *
 * Displays a single tip. Wrapper around TipItemBase for
 * character editor-specific typing.
 *
 * @module components/character-editor/help/TipItem
 */
"use client";

import { TipItemBase } from "@/core/components/tips/TipItemBase";
import type { Tip } from "@/tools/character-editor/lib/tips/types";

export interface TipItemProps {
  /** Tip data */
  tip: Tip;
}

/**
 * Individual tip display component
 */
export function TipItem({ tip }: TipItemProps) {
  return <TipItemBase tip={tip} />;
}

TipItem.displayName = "TipItem";
