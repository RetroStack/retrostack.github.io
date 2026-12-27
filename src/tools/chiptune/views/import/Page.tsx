"use client";

import { createLogger } from "@/core/lib/log";
import { couldNotSave, BACK_TO_LIBRARY } from "@/tools/chiptune/lib/messages";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/core/components/Button";
import { useToast } from "@/core/components/toast/useToast";
import { UploadIcon } from "@/core/components/icons/FileIcons";
import { PageLayout } from "@/layout/PageLayout";
import { decodeShareUrl, SONG_FILE_EXTENSION } from "@/tools/chiptune/lib/export/songFile";
import { decodeImportedFile, IMPORT_ACCEPT, IMPORT_ISSUES_HEADING, type ImportedFile, type ImportedKind } from "@/tools/chiptune/lib/import/importedFile";
import { saveImportedSong } from "@/tools/chiptune/lib/library/songActions";
import type { ValidationIssue } from "@/tools/chiptune/lib/model/validate";
import { CHIPTUNE_BASE_PATH, editHref } from "@/tools/chiptune/lib/toolConfig";
import type { Song } from "@/tools/chiptune/lib/types";
import { useImportAgentTools } from "@/tools/chiptune/views/import/useImportAgentTools";
import { TextInput } from "@/core/components/TextInput";
import { errorMessage } from "@/core/lib/errors";
import { useFileDrop } from "@/core/hooks/useFileDrop";

const log = createLogger("chiptune");

/**
 * Bring a song in from a file or a link.
 *
 * Both routes end the same way — a validated song saved as the reader's own
 * document — so they share one page rather than two that differ only in where
 * the bytes came from.
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  /*
   * A repaired song, held back until the reader has seen what was repaired.
   *
   * `validate.ts` opens with "Repairs are reported, never silent", and the
   * report was rendered — for about 120 milliseconds, in 3 of 147 polls, before
   * `save` navigated away. Nothing to read and nothing to go back to.
   */
  const [repaired, setRepaired] = useState<Song | null>(null);
  /** What the issues are of: a song file's repairs, or what a MIDI file had that does not fit. */
  const [issuesOf, setIssuesOf] = useState<ImportedKind>("song");
  const [linkText, setLinkText] = useState("");

  const save = useCallback(
    async (song: Song) => {
      const id = await saveImportedSong(song);
      toast.success("Song imported");
      router.push(editHref(id));
    },
    [router, toast],
  );

  /** Take what a file or a link gave: a song to save, or one to hold with its issues. `read` throws what to say. */
  const importFrom = useCallback(
    async (read: () => ImportedFile) => {
      setError(null);
      setIssues([]);
      try {
        const result = read();
        setIssuesOf(result.kind);
        setIssues(result.issues);
        if (result.issues.length > 0) {
          // Hold it here: the list below is the whole point of reporting.
          setRepaired(result.song);
          return;
        }
        await save(result.song);
      } catch (caught) {
        setError(errorMessage(caught, "Could not read that song."));
      }
    },
    [save],
  );
  const importLink = useCallback((link: string) => importFrom(() => ({ kind: "song", ...decodeShareUrl(link) })), [importFrom]);

  useImportAgentTools({
    show: (outcome) => {
      setError(outcome.error);
      setIssuesOf(outcome.kind);
      setIssues(outcome.issues);
      setRepaired(outcome.repaired);
    },
    push: router.push,
    toast,
  });

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      // The bytes, not the text: a MIDI file is not text.
      let bytes: Uint8Array;
      try {
        bytes = new Uint8Array(await file.arrayBuffer());
      } catch (caught) {
        // Gone, or not ours to read: said here, where it used to be said nowhere.
        log.error("the song file could not be read:", caught);
        setIssues([]);
        setRepaired(null);
        setError("Could not read that file.");
        return;
      }
      await importFrom(() => decodeImportedFile(bytes, file.name));
    },
    [importFrom],
  );

  const handleDropped = useCallback((files: FileList) => void handleFiles(files), [handleFiles]);
  const { isDragging, dropHandlers } = useFileDrop({ onFiles: handleDropped });

  return (
    <PageLayout
      title="Import Song"
      titleColor="amber"
      description={`Open a .${SONG_FILE_EXTENSION} or MIDI file, or paste a share link`}
      backUrl={CHIPTUNE_BASE_PATH}
      backText={BACK_TO_LIBRARY}
    >
      <div className="flex flex-col gap-4 max-w-xl">
        <section
          {...dropHandlers}
          className={`card-retro p-8 flex flex-col items-center justify-center text-center border-dashed transition-colors ${
            isDragging ? "border-retro-cyan bg-retro-cyan/5" : ""
          }`}
        >
          <div className="w-16 h-16 rounded-full bg-retro-cyan/10 flex items-center justify-center mb-4">
            <UploadIcon className="w-8 h-8 text-retro-cyan" />
          </div>
          <h2 className="text-lg font-medium text-gray-300 mb-2">Drop a song or MIDI file here</h2>
          <p className="text-sm text-gray-400 mb-4">or choose one from your computer</p>

          <input
            ref={inputRef}
            type="file"
            accept={IMPORT_ACCEPT}
            className="hidden"
            onChange={(event) => void handleFiles(event.target.files)}
          />
          <Button onClick={() => inputRef.current?.click()} variant="cyan">
            Choose file
          </Button>
        </section>

        <section className="card-retro p-6 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider">Share link</span>
            <TextInput
              type="text"
              value={linkText}
              onChange={(event) => setLinkText(event.target.value)}
              // Enter opens the link, as the button under the field does.
              onKeyDown={(event) => {
                if (event.key === "Enter" && linkText.trim()) void importLink(linkText);
              }}
              placeholder="https://…/shared/#…"
              className="transition-colors"
            />
          </label>
          <div>
            <Button onClick={() => void importLink(linkText)} variant="pink" disabled={!linkText.trim()}>
              Open link
            </Button>
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {issues.length > 0 && (
          <div className="rounded border border-retro-amber/40 bg-retro-amber/10 px-4 py-3 text-xs text-retro-amber-text">
            <p className="mb-1">{IMPORT_ISSUES_HEADING[issuesOf]}</p>
            <ul className="list-disc list-inside">
              {issues.map((issue) => (
                <li key={`${issue.path}-${issue.message}`}>
                  <span className="font-mono">{issue.path}</span> — {issue.message}
                </li>
              ))}
            </ul>
            {repaired && (
              <button
                onClick={() => {
                  const song = repaired;
                  setRepaired(null);
                  setError(null);
                  save(song).catch((caught: unknown) => {
                    // Still on offer: the song is nowhere else.
                    log.error("the imported song could not be saved:", caught);
                    setRepaired(song);
                    setError(errorMessage(caught, couldNotSave()));
                    toast.error(couldNotSave(caught));
                  });
                }}
                className="mt-3 px-3 py-1 rounded bg-retro-amber/20 hover:bg-retro-amber/30 text-retro-amber-text border border-retro-amber/40"
              >
                Open it anyway
              </button>
            )}
          </div>
        )}
      </div>
    </PageLayout>
  );
}
