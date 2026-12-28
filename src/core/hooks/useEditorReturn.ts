/**
 * Shared Editor Return Navigation Hook
 *
 * Manages return-to-editor navigation for sub-pages like import and export.
 * Reads URL search params to determine navigation context and provides
 * consistent back button behavior.
 *
 * @module hooks/useEditorReturn
 */
"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";

export interface UseEditorReturnOptions {
  /** Default back URL when not from editor (e.g., '/tools/character-rom-editor') */
  defaultBackUrl: string;
  /** Default back label when not from editor. Default: 'Back to Library' */
  defaultBackLabel?: string;
  /** Edit page path for building return URL (e.g., '/tools/character-rom-editor/edit') */
  editPagePath: string;
}

export interface UseEditorReturnResult {
  /** URL to navigate back to */
  backUrl: string;
  /** Label text for the back link */
  backLabel: string;
  /** Whether the user navigated from the editor */
  isFromEditor: boolean;
  /** The document/character set ID being edited (if from editor) */
  editId: string | null;
  /** Build URL search params string for passing to child routes */
  buildEditorReturnParams: () => string;
  /** Build URL with return params for a given path */
  buildReturnUrl: (path: string) => string;
}

const DEFAULT_BACK_LABEL = "Back to Library";
/** The way back to an editor, wherever a page offers one. */
export const BACK_TO_EDITOR = "Back to Editor";

/**
 * Hook for managing return-to-editor navigation
 *
 * Reads `from` and `editId` from URL search params to determine
 * if the user came from the editor. Provides navigation helpers
 * for consistent back button behavior.
 *
 * @param options - Configuration for default back URL, label, and edit page path
 * @returns Navigation helpers including backUrl, backLabel, and param builder
 *
 * @example
 * ```tsx
 * const { backUrl, backLabel } = useEditorReturn({
 *   defaultBackUrl: '/tools/character-rom-editor',
 *   editPagePath: '/tools/character-rom-editor/edit',
 * });
 * return <Link href={backUrl}>{backLabel}</Link>;
 * ```
 *
 * @example
 * ```tsx
 * // Pass context to sub-pages
 * const { buildReturnUrl } = useEditorReturn({
 *   defaultBackUrl: '/tools/binary-rom-editor',
 *   editPagePath: '/tools/binary-rom-editor/edit',
 * });
 * return <Link href={buildReturnUrl('/tools/binary-rom-editor/export')}>Export</Link>;
 * ```
 */
export function useEditorReturn(options: UseEditorReturnOptions): UseEditorReturnResult {
  const searchParams = useSearchParams();

  const from = searchParams.get("from");
  const editId = searchParams.get("editId");

  const isFromEditor = from === "editor" && editId !== null;

  const backUrl = useMemo(() => {
    if (isFromEditor && editId) {
      // As one value of the address: the id was read from one, and went back in as it stood.
      return `${options.editPagePath}?id=${encodeURIComponent(editId)}`;
    }
    return options.defaultBackUrl;
  }, [isFromEditor, editId, options.editPagePath, options.defaultBackUrl]);

  const backLabel = useMemo(() => {
    if (isFromEditor) {
      return BACK_TO_EDITOR;
    }
    return options.defaultBackLabel ?? DEFAULT_BACK_LABEL;
  }, [isFromEditor, options.defaultBackLabel]);

  const buildEditorReturnParams = useMemo(() => {
    return () => {
      if (isFromEditor && editId) {
        return `from=editor&editId=${encodeURIComponent(editId)}`;
      }
      return "";
    };
  }, [isFromEditor, editId]);

  const buildReturnUrl = useMemo(() => {
    return (path: string) => {
      const params = buildEditorReturnParams();
      if (params) {
        const separator = path.includes("?") ? "&" : "?";
        return `${path}${separator}${params}`;
      }
      return path;
    };
  }, [buildEditorReturnParams]);

  return {
    backUrl,
    backLabel,
    isFromEditor,
    editId,
    buildEditorReturnParams,
    buildReturnUrl,
  };
}
