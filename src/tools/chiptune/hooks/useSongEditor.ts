"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { useDirtyHistory } from "@/core/editor/hooks/useDirtyHistory";
import type { HistoryEntry } from "@/core/editor/lib/types";
import { createLocalStorageWrapper, type IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { useSongAutoSave, type SongAutoSaveData } from "@/tools/chiptune/hooks/useSongAutoSave";
import { seedBuiltinSongs } from "@/tools/chiptune/lib/content/seed";
import type { SongEdit } from "@/tools/chiptune/lib/model/reducers";
import { renameSong } from "@/tools/chiptune/lib/model/reducers";
import type { IChiptuneStorage } from "@/tools/chiptune/lib/storage/interfaces";
import { fromSerializedSong, toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { chiptuneStorage } from "@/tools/chiptune/lib/storage/storage";
import { saveSongCopy } from "@/tools/chiptune/lib/library/songActions";
import type { Song } from "@/tools/chiptune/lib/types";
import type { UseAutoSaveBaseResult } from "@/core/hooks/useAutoSaveBase";
import { errorMessage } from "@/core/lib/errors";
import { createLogger } from "@/core/lib/log";

const log = createLogger("chiptune");

/**
 * How many undo steps to keep.
 *
 * `useHistoryBase` is unlimited by default and stores a full snapshot per entry.
 * A song is small, but an editing session is thousands of note edits, and an
 * unbounded stack of whole songs is a leak with a long fuse.
 */
export const MAX_HISTORY = 100;

export interface UseSongEditorOptions {
  songId: string | null;
  storage?: IChiptuneStorage;
  kvStorage?: IKeyValueStorage;
  autoSaveEnabled?: boolean;
}

export interface UseSongEditorResult {
  song: Song | null;
  loading: boolean;
  error: string | null;
  isDirty: boolean;
  isReadOnly: boolean;
  isSaving: boolean;

  /** Apply a reducer's result, recording its label in the history. */
  apply: (edit: SongEdit) => void;
  /** Apply a reducer against the current song without threading it through. */
  edit: (produce: (song: Song) => SongEdit) => void;

  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  history: HistoryEntry<Song | null>[];
  historyIndex: number;
  jumpToHistory: (index: number) => void;
  clearHistory: () => void;
  /** Group a drag into one undo step. */
  startBatch: () => void;
  endBatch: (label?: string) => void;

  save: () => Promise<void>;
  /** Save a copy of the song as it is here, under the name given or its own with "(Copy)". Gives the copy's id. */
  duplicate: (name?: string) => Promise<string | null>;
  rename: (name: string) => void;
  autoSave: UseAutoSaveBaseResult<SongAutoSaveData>;
  /** Adopt a recovered song, replacing what was loaded. */
  recoverSong: (song: Song) => void;
}

/**
 * Editing state for one song.
 *
 * Every mutation goes through a labelled reducer, so the shared history slider
 * reads as a list of things that happened ("Added note C-4", "Moved clip to bar
 * 9") rather than an opaque row of ticks.
 */
export function useSongEditor(options: UseSongEditorOptions): UseSongEditorResult {
  const storage = useMemo(() => options.storage ?? chiptuneStorage, [options.storage]);
  const kvStorage = useMemo(() => options.kvStorage ?? createLocalStorageWrapper(), [options.kvStorage]);
  const { songId } = options;

  const [loading, setLoading] = useState(songId !== null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isReadOnly, setIsReadOnly] = useState(false);

  /**
   * The history also knows which of its songs is the one in storage, and
   * `isDirty` is whether the song on screen is that one. Reducers always
   * return a new object, so that is an identity comparison, with no deep
   * compare per keystroke - and undo and redo are followed for free. The
   * character editor tracks its unsaved state the same way.
   */
  const history = useDirtyHistory<Song | null>(null, MAX_HISTORY);
  const { resetState, setState, isDirty, markSaved } = history;
  const song = history.state;

  useEffect(() => {
    if (!songId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        await storage.initialize();
        let stored = await storage.getById(songId);

        // Seeding is the library hook's job, so a profile that has never opened
        // the library has no built-ins to find — which is every bookmark, share
        // link and hard reload of an edit URL on a new machine. Seeding on a
        // miss and looking again is what makes those addresses work; a song that
        // genuinely is not there costs one no-op seed and still reports missing.
        if (!stored && cancelled === false) {
          await seedBuiltinSongs(storage, kvStorage);
          stored = await storage.getById(songId);
        }
        if (cancelled) return;

        if (!stored) {
          setError("That song is no longer in your library.");
          setLoading(false);
          return;
        }

        // `chipsKey` is a storage index, not part of the domain model; dropping
        // it here keeps the editor from carrying a stale copy around.
        const loaded = fromSerializedSong(stored);
        resetState(loaded);
        setIsReadOnly(loaded.metadata.isBuiltIn === true);
      } catch (caught) {
        if (cancelled) return;
        log.error(`song "${songId}" could not be opened:`, caught);
        setError(errorMessage(caught, "Could not open that song."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [songId, storage, kvStorage, resetState]);

  /**
   * The song as of the last edit, which can be ahead of the render.
   *
   * `edit` used to read the song from its render, so two edits made before
   * React rendered in between (an agent's calls, a fast double click) both
   * started from the same song and the second silently dropped the first.
   * Each edit now builds on the one before it, and undo, redo and loading
   * bring the ref back to what is on screen.
   */
  const latestSong = useRef<Song | null>(song);
  useLayoutEffect(() => {
    latestSong.current = song;
  }, [song]);

  const apply = useCallback(
    (edit: SongEdit) => {
      latestSong.current = edit.song;
      setState(edit.song, edit.label);
    },
    [setState],
  );

  const edit = useCallback(
    (produce: (song: Song) => SongEdit) => {
      const current = latestSong.current;
      // A built-in is not edited, whatever control was left enabled: it cannot
      // be saved, so a change would only be unsaved work nobody can keep.
      if (!current || isReadOnly) return;
      apply(produce(current));
    },
    [apply, isReadOnly],
  );

  const rename = useCallback((name: string) => edit((current) => renameSong(current, name)), [edit]);

  const autoSave = useSongAutoSave({
    songId,
    song,
    isDirty,
    enabled: options.autoSaveEnabled !== false && !isReadOnly,
    kvStorage: options.kvStorage,
  });

  const { clearAutoSave } = autoSave;

  /**
   * Write the song out.
   *
   * Saving is not an edit, so it must not touch the history. This used to end
   * with `setState(stamped, "Saved")`, whose comment claimed to "replace the
   * present entry rather than adding one" — something `useHistoryBase.setState`
   * cannot do: it unconditionally pushes the previous present onto the past. So
   * saving burned an undo step, the badge flipped straight back to "Unsaved"
   * because the pushed entry made `song` a new object, and the user's first
   * Undo after a save undid the save rather than their last edit.
   *
   * The timestamp is stamped onto the copy going to storage, not onto the
   * in-memory song. Nothing in the editor displays it, and keeping the object
   * identity is what lets the dirty check stay a reference comparison — the same
   * shape `useCharacterEditor.markSaved` uses.
   */
  const save = useCallback(async () => {
    if (!song || isReadOnly) return;
    setIsSaving(true);
    try {
      const stamped: Song = { ...song, metadata: { ...song.metadata, updatedAt: Date.now() } };
      await storage.save(toSerializedSong(stamped));
      // This render's `markSaved`: it records the song that was written, so
      // an edit made while the write was running stays unsaved.
      markSaved();
      // The crash copy goes only when what was written is still what the
      // editor holds. An edit made meanwhile is in that copy and nowhere else.
      if (latestSong.current === song) clearAutoSave();
    } finally {
      setIsSaving(false);
    }
  }, [song, isReadOnly, storage, markSaved, clearAutoSave]);

  /**
   * Save a copy of the song as the editor holds it, with the changes it has
   * not saved, and return the copy's id. The open song is not saved by it. A
   * built-in song is copied too: that is how one is changed.
   */
  const duplicate = useCallback(
    async (name?: string) => (song ? saveSongCopy(storage, toSerializedSong(song), name) : null),
    [song, storage],
  );

  // A recovered draft is in no store until it is saved.
  const recoverSong = useCallback((recovered: Song) => resetState(recovered, { unsaved: true }), [resetState]);

  return {
    song,
    loading,
    error,
    isDirty,
    isReadOnly,
    isSaving,
    apply,
    edit,
    undo: history.undo,
    redo: history.redo,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    history: history.history,
    historyIndex: history.historyIndex,
    jumpToHistory: history.jumpToHistory,
    clearHistory: history.clearHistory,
    startBatch: history.startBatch,
    endBatch: history.endBatch,
    save,
    duplicate,
    rename,
    autoSave,
    recoverSong,
  };
}
