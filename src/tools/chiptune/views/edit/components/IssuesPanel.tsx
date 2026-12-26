"use client";

import { useMemo, useState } from "react";

import { Modal, ModalContent, ModalHeader } from "@/core/components/Modal";
import { ErrorIcon, InfoIcon, WarningIcon } from "@/core/components/icons/StatusIcons";
import { explainSilence, findSongIssues, type IssueSeverity, type IssueTarget, type SongIssue } from "@/tools/chiptune/lib/model/diagnostics";
import type { Song, TrackId } from "@/tools/chiptune/lib/types";

export interface IssuesPanelProps {
  song: Song;
  isOpen: boolean;
  onClose: () => void;
  /** Selected track and clip, so "why can't I hear this?" has a subject. */
  selectedTrackId: TrackId | null;
  selectedClipId: string | null;
  onGoTo: (target: IssueTarget) => void;
  /** Delete a pattern no clip plays, from its own row. Left out where the song is not edited. */
  onDeletePattern?: (patternId: string) => void;
}

const SEVERITY_STYLE: Record<IssueSeverity, { text: string; icon: React.ReactNode; label: string }> = {
  error: { text: "text-red-400", icon: <ErrorIcon className="w-4 h-4" />, label: "Error" },
  warning: { text: "text-retro-amber", icon: <WarningIcon className="w-4 h-4" />, label: "Warning" },
  info: { text: "text-retro-cyan", icon: <InfoIcon className="w-4 h-4" />, label: "Note" },
};

/**
 * Everything wrong with the song, and a way to reach each of it.
 *
 * Every row clicks through to the thing it is about. That is the difference
 * between a beginner fixing a problem and a beginner giving up: a list that only
 * describes a fault leaves you hunting for it.
 */
export function IssuesPanel({
  song,
  isOpen,
  onClose,
  selectedTrackId,
  selectedClipId,
  onGoTo,
  onDeletePattern,
}: IssuesPanelProps) {
  const issues = useMemo(() => (isOpen ? findSongIssues(song) : []), [song, isOpen]);
  /**
   * The answer to "Why can't I hear this?", kept with what it was asked of.
   * It is shown only while that is still the selection, and not after the
   * panel has been closed: it stayed on, under another track's name.
   */
  const subject = `${selectedTrackId ?? ""}|${selectedClipId ?? ""}`;
  const [explained, setExplained] = useState<{ subject: string; text: string } | null>(null);
  const explanation = explained?.subject === subject ? explained.text : null;
  const selectedTrack = selectedTrackId ? song.tracks.find((track) => track.id === selectedTrackId) : undefined;

  const close = () => {
    setExplained(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} size="lg">
      <ModalHeader onClose={close} showCloseButton>
        Issues
      </ModalHeader>
      <ModalContent className="flex flex-col gap-3">
        {selectedTrackId && (
          <div className="rounded border border-retro-grid/40 bg-retro-navy/40 p-3">
            {/* Which track the question is about: several of its answers do not name one. */}
            {selectedTrack && <p className="mb-2 text-[10px] text-gray-400">{`About "${selectedTrack.name}"`}</p>}
            <button
              type="button"
              onClick={() => setExplained({ subject, text: explainSilence(song, selectedTrackId, selectedClipId ?? undefined) })}
              className="px-3 py-1.5 text-xs rounded bg-retro-cyan/20 text-retro-cyan hover:bg-retro-cyan/30 transition-colors touch-target"
            >
              Why can&apos;t I hear this?
            </button>
            {/* A status: the answer to a button, read out when it arrives. */}
            {explanation && (
              <p role="status" className="mt-2 text-xs text-gray-300">
                {explanation}
              </p>
            )}
          </div>
        )}

        {issues.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-retro-cyan/10 flex items-center justify-center mb-4">
              <InfoIcon className="w-8 h-8 text-retro-cyan" />
            </div>
            <h3 className="text-lg font-medium text-gray-300 mb-2">Nothing to fix</h3>
            <p className="text-sm text-gray-400">Every clip resolves, every note fits, and nothing is silenced.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-1 max-h-[26rem] overflow-y-auto">
            {issues.map((issue) => (
              <IssueRow key={issue.id} issue={issue} onGoTo={onGoTo} onClose={close} onDeletePattern={onDeletePattern} />
            ))}
          </ul>
        )}
      </ModalContent>
    </Modal>
  );
}

function IssueRow({
  issue,
  onGoTo,
  onClose,
  onDeletePattern,
}: {
  issue: SongIssue;
  onGoTo: (target: IssueTarget) => void;
  onClose: () => void;
  onDeletePattern?: (patternId: string) => void;
}) {
  const style = SEVERITY_STYLE[issue.severity];
  const reachable = Boolean(issue.target.trackId || issue.target.clipId || issue.target.patternId);
  // The one issue whose fix the panel can make itself: a pattern no clip plays is deleted, as its row says to.
  const deletable = issue.kind === "unused-pattern" ? issue.target.patternId : undefined;

  return (
    <li className="flex items-stretch gap-1">
      <button
        type="button"
        disabled={!reachable}
        onClick={() => {
          onGoTo(issue.target);
          onClose();
        }}
        className={`flex-1 min-w-0 text-left p-2.5 rounded border border-retro-grid/30 bg-retro-navy/30 transition-colors ${
          reachable ? "hover:border-retro-grid/60 hover:bg-retro-purple/30 cursor-pointer" : "cursor-default"
        }`}
      >
        <span className="flex items-start gap-2">
          <span className={`${style.text} flex-shrink-0 mt-0.5`} aria-label={style.label}>
            {style.icon}
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-gray-200">{issue.message}</span>
            <span className="block text-[10px] text-gray-400 mt-0.5">{issue.fix}</span>
          </span>
        </span>
      </button>
      {deletable && onDeletePattern && (
        <button
          type="button"
          aria-label="Delete Pattern"
          onClick={() => onDeletePattern(deletable)}
          className="flex-shrink-0 px-3 text-xs rounded border border-retro-grid/30 text-red-400 hover:bg-red-500/10 transition-colors touch-target"
        >
          Delete
        </button>
      )}
    </li>
  );
}

/** The status-bar button, badged with the count of things that need attention. */
export function IssuesButton({ song, onClick }: { song: Song; onClick: () => void }) {
  const counts = useMemo(() => {
    const issues = findSongIssues(song);
    return {
      total: issues.length,
      errors: issues.filter((issue) => issue.severity === "error").length,
      warnings: issues.filter((issue) => issue.severity === "warning").length,
      notes: issues.filter((issue) => issue.severity === "info").length,
    };
  }, [song]);

  /**
   * Every severity, because the badge counts every severity.
   *
   * The label named only errors and warnings while the badge showed the total,
   * so a song whose only issue was a note read "Issues 1" beside "0 errors, 0
   * warnings" — the two halves of the same control disagreeing. Counting notes
   * out of the badge instead would have been the wrong repair: it is the only
   * indication that the note is there at all.
   */
  const label = useMemo(() => {
    const parts = [
      `${counts.errors} error${counts.errors === 1 ? "" : "s"}`,
      `${counts.warnings} warning${counts.warnings === 1 ? "" : "s"}`,
      `${counts.notes} note${counts.notes === 1 ? "" : "s"}`,
    ];
    return `Issues: ${parts.join(", ")}`;
  }, [counts]);

  const tone =
    counts.errors > 0 ? "text-red-400" : counts.warnings > 0 ? "text-retro-amber" : "text-gray-400";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] transition-colors hover:bg-retro-purple/30 ${tone}`}
      aria-label={label}
    >
      {counts.errors > 0 ? (
        <ErrorIcon className="w-3.5 h-3.5" />
      ) : counts.warnings > 0 ? (
        <WarningIcon className="w-3.5 h-3.5" />
      ) : (
        <InfoIcon className="w-3.5 h-3.5" />
      )}
      Issues
      {counts.total > 0 && <span className="font-mono">{counts.total}</span>}
    </button>
  );
}
