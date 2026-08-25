"use client";

import { useCallback } from "react";

import { useAutoSaveBase, type AutoSaveDataBase, type UseAutoSaveBaseResult } from "@/core/hooks/useAutoSaveBase";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { CHIPTUNE_STORAGE_KEY_AUTOSAVE } from "@/tools/chiptune/lib/storage/keys";
import type { Song } from "@/tools/chiptune/lib/types";

/**
 * A crash copy of the song being edited.
 *
 * The whole song is stored rather than a diff: a song is small — kilobytes of
 * JSON even for a long one — and recovery has to work from a cold start, where
 * there is nothing to diff against.
 */
export interface SongAutoSaveData extends AutoSaveDataBase {
  song: Song;
}

export interface UseSongAutoSaveOptions {
  songId: string | null;
  song: Song | null;
  isDirty: boolean;
  enabled?: boolean;
  kvStorage?: IKeyValueStorage;
}

/**
 * Auto-save for the song editor.
 *
 * A thin wrapper over the shared base, matching every other tool: localStorage
 * rather than IndexedDB, so a crash copy is one synchronous write and survives
 * a `beforeunload` that has no time to await a transaction.
 */
export function useSongAutoSave(options: UseSongAutoSaveOptions): UseAutoSaveBaseResult<SongAutoSaveData> {
  const { songId, song, isDirty, enabled = true, kvStorage } = options;

  const createSaveData = useCallback(
    (): SongAutoSaveData => ({
      entityId: songId ?? "",
      song: song as Song,
      timestamp: Date.now(),
      isDirty,
    }),
    [songId, song, isDirty],
  );

  const validateRecoveryData = useCallback(
    (data: SongAutoSaveData, entityId: string): boolean =>
      data.entityId === entityId && data.isDirty && Boolean(data.song),
    [],
  );

  return useAutoSaveBase<SongAutoSaveData>({
    entityId: songId,
    isDirty,
    enabled: enabled && song !== null,
    storageKey: CHIPTUNE_STORAGE_KEY_AUTOSAVE,
    createSaveData,
    validateRecoveryData,
    kvStorage,
  });
}
