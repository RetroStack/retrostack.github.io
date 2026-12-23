"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/core/components/Button";
import { useToast } from "@/core/components/toast/useToast";
import { PageLayout } from "@/layout/PageLayout";
import { SongPreview } from "@/tools/chiptune/components/library/SongPreview";
import { decodeShareUrl } from "@/tools/chiptune/lib/export/songFile";
import { saveImportedSong } from "@/tools/chiptune/lib/library/songActions";
import { formatChips, formatDuration } from "@/tools/chiptune/lib/library/listItem";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { rowsToSeconds } from "@/tools/chiptune/lib/model/position";
import { chipsKeyFor, toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_BASE_PATH, CHIPTUNE_EDIT_PATH } from "@/tools/chiptune/lib/toolConfig";
import type { Song } from "@/tools/chiptune/lib/types";
import { useSharedSongAgentTools } from "@/tools/chiptune/views/shared/useSharedSongAgentTools";
import { errorMessage } from "@/core/lib/errors";

/**
 * The fragment is the song, and it can change with the page left standing: a
 * second share link pasted over the first differs only in its fragment, which
 * the browser changes in place. That is the one change to follow.
 */
const subscribeToFragment = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

const readHref = () => window.location.href;

/**
 * A song someone sent you.
 *
 * The whole song travels in the URL fragment, so nothing is fetched and nothing
 * was ever uploaded — the link is the storage. It is shown before it is saved,
 * because opening a stranger's link should not silently add to your library.
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();

  const [isSaving, setIsSaving] = useState(false);

  // The fragment does not exist during prerender, so the server snapshot is
  // empty and the page shows its skeleton until hydration reads the real URL.
  const href = useSyncExternalStore(subscribeToFragment, readHref, () => "");

  const { song, error } = useMemo<{ song: Song | null; error: string | null }>(() => {
    if (!href) return { song: null, error: null };
    try {
      return { song: decodeShareUrl(href).song, error: null };
    } catch (caught) {
      return { song: null, error: errorMessage(caught, "That link could not be opened.") };
    }
  }, [href]);

  useSharedSongAgentTools({ song, error, push: router.push, toast });

  const handleSave = useCallback(async () => {
    if (!song) return;
    setIsSaving(true);
    try {
      const id = await saveImportedSong(song);
      toast.success("Song added to your library");
      router.push(`${CHIPTUNE_EDIT_PATH}/?id=${id}`);
    } catch (caught) {
      console.error("Failed to save shared song:", caught);
      toast.error("Could not save that song");
      setIsSaving(false);
    }
  }, [song, router, toast]);

  return (
    <PageLayout
      title="Shared Song"
      titleColor="amber"
      description="Someone sent you a song — have a look before you keep it"
      backUrl={CHIPTUNE_BASE_PATH}
      backText="Back to Songs"
    >
      {error ? (
        <div className="card-retro p-6 text-center max-w-xl">
          <p className="text-sm text-red-400 mb-4">{error}</p>
          <Button href={CHIPTUNE_BASE_PATH} variant="cyan">
            Back to songs
          </Button>
        </div>
      ) : !song ? (
        <div className="card-retro p-6 animate-pulse max-w-xl">
          <div className="h-4 bg-retro-grid/30 rounded w-1/3" />
          <div className="h-16 bg-black/30 rounded mt-3" />
        </div>
      ) : (
        <div className="flex flex-col gap-4 max-w-xl">
          <section className="card-retro p-6">
            <h2 className="text-sm font-semibold text-retro-cyan">{song.metadata.name}</h2>
            {song.metadata.author && <p className="text-xs text-gray-400 mt-0.5">by {song.metadata.author}</p>}
            {song.metadata.description && <p className="text-xs text-gray-400 mt-2">{song.metadata.description}</p>}

            <div className="mt-4 rounded bg-black/30 py-2">
              <SongPreview song={toSerializedSong(song)} />
            </div>

            <div className="mt-3 flex items-center gap-2 text-[10px]">
              <span className="px-1.5 py-0.5 bg-retro-purple/30 text-retro-pink rounded">
                {formatChips(chipsKeyFor(song))}
              </span>
              <span className="font-mono text-gray-400">{song.tempo.bpm} BPM</span>
              <span className="font-mono text-gray-400">
                {formatDuration(rowsToSeconds(resolveSongEndRow(song), song.tempo))}
              </span>
              <span className="text-gray-400">
                {song.tracks.length} track{song.tracks.length === 1 ? "" : "s"}
              </span>
            </div>
          </section>

          <div className="flex gap-2">
            <Button onClick={() => void handleSave()} variant="pink" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save to Library"}
            </Button>
            <Button href={CHIPTUNE_BASE_PATH} variant="cyan">
              No thanks
            </Button>
          </div>

          <p className="text-[10px] text-gray-500">
            The whole song travelled inside the link. Nothing was uploaded, and nothing is stored until you save it.
          </p>
        </div>
      )}
    </PageLayout>
  );
}
