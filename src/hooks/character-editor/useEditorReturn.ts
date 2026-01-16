/**
 * Character ROM Editor - Editor Return Navigation Hook
 *
 * Thin wrapper around the shared useEditorReturn hook with
 * character editor-specific defaults.
 *
 * @module hooks/character-editor/useEditorReturn
 */
"use client";

import {
  useEditorReturn as useEditorReturnBase,
  type UseEditorReturnResult,
} from "@/hooks/useEditorReturn";

export type { UseEditorReturnResult };

export interface UseEditorReturnOptions {
  /** Default back URL when not from editor. Default: '/tools/character-rom-editor' */
  defaultBackUrl?: string;
  /** Default back label when not from editor. Default: 'Back to Library' */
  defaultBackLabel?: string;
}

const DEFAULT_BACK_URL = "/tools/character-rom-editor";
const EDIT_PAGE_PATH = "/tools/character-rom-editor/edit";

/**
 * Hook for managing return-to-editor navigation in the Character ROM Editor
 *
 * @param options - Optional configuration for default back URL and label
 * @returns Navigation helpers including backUrl, backLabel, and param builder
 *
 * @example
 * ```tsx
 * const { backUrl, backLabel } = useEditorReturn();
 * return <Link href={backUrl}>{backLabel}</Link>;
 * ```
 */
export function useEditorReturn(options?: UseEditorReturnOptions): UseEditorReturnResult {
  return useEditorReturnBase({
    defaultBackUrl: options?.defaultBackUrl ?? DEFAULT_BACK_URL,
    defaultBackLabel: options?.defaultBackLabel,
    editPagePath: EDIT_PAGE_PATH,
  });
}
