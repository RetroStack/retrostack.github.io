"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/core/components/Button";
import { useToast } from "@/core/components/toast/useToast";
import { UploadIcon } from "@/core/components/icons/FileIcons";
import { PageLayout } from "@/layout/PageLayout";
import { decodeShareUrl, decodeSongFile, SONG_FILE_EXTENSION } from "@/tools/chiptune/lib/export/songFile";
import { saveImportedSong } from "@/tools/chiptune/lib/library/songActions";
import type { ValidationIssue } from "@/tools/chiptune/lib/model/validate";
import { CHIPTUNE_EDIT_PATH } from "@/tools/chiptune/lib/toolConfig";
import type { Song } from "@/tools/chiptune/lib/types";
import { useImportAgentTools } from "@/tools/chiptune/views/import/useImportAgentTools";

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
  const [isDragging, setIsDragging] = useState(false);
  const [linkText, setLinkText] = useState("");

  const save = useCallback(
    async (song: Song) => {
      const id = await saveImportedSong(song);
      toast.success("Song imported");
      router.push(`${CHIPTUNE_EDIT_PATH}/?id=${id}`);
    },
    [router, toast],
  );

  const importText = useCallback(
    async (text: string, from: "file" | "link") => {
      setError(null);
      setIssues([]);
      try {
        const result = from === "file" ? decodeSongFile(text) : decodeShareUrl(text);
        setIssues(result.issues);
        if (result.issues.length > 0) {
          // Hold it here: the list below is the whole point of reporting.
          setRepaired(result.song);
          return;
        }
        await save(result.song);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not read that song.");
      }
    },
    [save],
  );

  useImportAgentTools({
    show: (outcome) => {
      setError(outcome.error);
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
      let text: string;
      try {
        text = await file.text();
      } catch (caught) {
        // Gone, or not ours to read: said here, where it used to be said nowhere.
        console.error("Could not read the song file:", caught);
        setIssues([]);
        setRepaired(null);
        setError("Could not read that file.");
        return;
      }
      await importText(text, "file");
    },
    [importText],
  );

  return (
    <PageLayout
      title="Import Song"
      titleColor="amber"
      description={`Open a .${SONG_FILE_EXTENSION} file, or paste a share link`}
      backUrl="/tools/chiptune-studio"
      backText="Back to Songs"
    >
      <div className="flex flex-col gap-4 max-w-xl">
        <section
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            void handleFiles(event.dataTransfer.files);
          }}
          className={`card-retro p-8 flex flex-col items-center justify-center text-center border-dashed transition-colors ${
            isDragging ? "border-retro-cyan bg-retro-cyan/5" : ""
          }`}
        >
          <div className="w-16 h-16 rounded-full bg-retro-cyan/10 flex items-center justify-center mb-4">
            <UploadIcon className="w-8 h-8 text-retro-cyan" />
          </div>
          <h2 className="text-lg font-medium text-gray-300 mb-2">Drop a song file here</h2>
          <p className="text-sm text-gray-400 mb-4">or choose one from your computer</p>

          <input
            ref={inputRef}
            type="file"
            accept=".json,application/json"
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
            <input
              type="text"
              value={linkText}
              onChange={(event) => setLinkText(event.target.value)}
              placeholder="https://…/shared/#…"
              className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan transition-colors"
            />
          </label>
          <div>
            <Button onClick={() => void importText(linkText, "link")} variant="pink" disabled={!linkText.trim()}>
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
            <p className="mb-1">The file needed repairing before it could be opened:</p>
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
                    console.error("Could not save the imported song:", caught);
                    setRepaired(song);
                    setError(caught instanceof Error ? caught.message : "Could not save that song.");
                    toast.error("Could not save that song");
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
