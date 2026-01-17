/**
 * Tip Item Component
 *
 * Displays a single tip. Wrapper around TipItemBase for
 * character editor-specific typing.
 *
 * @module components/character-editor/help/TipItem
 */
"use client";

import { TipItemBase } from "@/components/ui/tips/TipItemBase";
import type { Tip } from "@/lib/character-editor/tips/types";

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
