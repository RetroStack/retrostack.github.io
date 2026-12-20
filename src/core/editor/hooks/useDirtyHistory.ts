"use client";

import { useCallback, useState } from "react";
import { useHistoryBase, type UseHistoryBaseResult } from "@/core/editor/hooks/useHistoryBase";

/** In place of a saved state when there is none: a recovered draft is in no store, whatever it holds. */
const NOT_SAVED = Symbol("not saved");

export interface UseDirtyHistoryResult<T> extends Omit<UseHistoryBaseResult<T>, "resetState"> {
  /** True when what is on screen is not what was last saved or loaded. */
  isDirty: boolean;
  /**
   * Record the state of the render this function came from as saved.
   *
   * A save handler holds it while it waits for storage, so an edit made in
   * the meantime stays unsaved - it is not what was written.
   */
  markSaved: () => void;
  /**
   * Start over from `state` with an empty history. It counts as saved, having
   * just been loaded, unless `unsaved` says it is in no store yet.
   */
  resetState: (state: T, options?: { unsaved?: boolean }) => void;
}

/**
 * An undo history that knows which of its states is the saved one.
 *
 * "Unsaved" is whether the present state is that one, by identity: undo and
 * redo hand back the objects that were put in, so walking the history onto
 * the saved state reads clean and walking off it reads dirty. A flag that
 * edits set and saves clear gets both wrong.
 */
export function useDirtyHistory<T>(initialState: T, maxHistory: number = Infinity): UseDirtyHistoryResult<T> {
  const { resetState: resetHistory, ...history } = useHistoryBase<T>(initialState, maxHistory);
  const { state } = history;
  // Functions as arguments because `T` may itself be a function, which React
  // would otherwise call.
  const [saved, setSaved] = useState<T | typeof NOT_SAVED>(() => initialState);

  const markSaved = useCallback(() => setSaved(() => state), [state]);

  const resetState = useCallback(
    (next: T, options?: { unsaved?: boolean }) => {
      resetHistory(next);
      setSaved(() => (options?.unsaved ? NOT_SAVED : next));
    },
    [resetHistory],
  );

  return { ...history, isDirty: state !== saved, markSaved, resetState };
}
