"use client";

import { useCallback, useId, useState } from "react";

import { noteRect, type PianoRollScale } from "@/tools/chiptune/lib/pianoRollGeometry";
import {
  describeAction,
  describeNote,
  navigationOrder,
  rollKeyAction,
  type RollKeyAction,
} from "@/tools/chiptune/lib/rollKeyboard";
import type { Note, Pattern, SongTempo } from "@/tools/chiptune/lib/types";

export interface PianoRollNoteListProps {
  pattern: Pattern;
  scale: PianoRollScale;
  tempo: SongTempo;
  snapRows: number;
  defaultLengthRows: number;
  readOnly: boolean;
  selectedNoteIds: ReadonlySet<string>;
  onSelectNotes: (ids: string[], additive: boolean) => void;
  /** Returns the new note's id, which is what the focus then moves to. */
  onAddNote: (startRow: number, pitch: number, lengthRows: number) => string | undefined;
  onMoveNote: (noteId: string, startRow: number, pitch: number) => void;
  onResizeNote: (noteId: string, lengthRows: number) => void;
  onEraseNote: (noteId: string) => void;
  onAudition: (pitch: number) => void;
}

/**
 * The piano roll, for a keyboard and a screen reader.
 *
 * A `<canvas>` conveys nothing to assistive technology and cannot be reached
 * without a pointer, so the notes exist a second time here as a listbox: one
 * option per note, positioned over the drawn one so focus rings land where the
 * note is. Nothing is painted — the canvas underneath is still the picture.
 *
 * Each option is an empty box whose accessible name comes from `aria-label`.
 * Putting the note's name inside it as text would draw a second set of labels
 * over the ones the canvas already renders.
 */
export function PianoRollNoteList({
  pattern,
  scale,
  tempo,
  snapRows,
  defaultLengthRows,
  readOnly,
  selectedNoteIds,
  onSelectNotes,
  onAddNote,
  onMoveNote,
  onResizeNote,
  onEraseNote,
  onAudition,
}: PianoRollNoteListProps) {
  const listId = useId();
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const ordered = navigationOrder(pattern.notes);

  // A note can be deleted, or the pattern swapped, out from under the focus.
  // Validated on read rather than cleared from an effect: a stale id reads as
  // nothing focused, and `aria-activedescendant` never points at an element
  // that is not there.
  const activeId = focusedId && pattern.notes.some((note) => note.id === focusedId) ? focusedId : null;

  const perform = useCallback(
    (action: RollKeyAction) => {
      switch (action.kind) {
        case "focus":
          setFocusedId(action.noteId);
          onSelectNotes([action.noteId], false);
          break;
        case "move":
          onMoveNote(action.noteId, action.startRow, action.pitch);
          break;
        case "resize":
          onResizeNote(action.noteId, action.lengthRows);
          break;
        case "add": {
          // Focus follows the new note. Without this, Enter adds notes forever
          // and every other key has nothing to act on.
          const added = onAddNote(action.startRow, action.pitch, action.lengthRows);
          if (added) setFocusedId(added);
          break;
        }
        case "remove":
          onEraseNote(action.noteId);
          setFocusedId(null);
          break;
      }
    },
    [onSelectNotes, onMoveNote, onResizeNote, onAddNote, onEraseNote],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const action = rollKeyAction(
        { key: event.key, shiftKey: event.shiftKey },
        {
          notes: pattern.notes,
          focusedId: activeId,
          snapRows,
          patternRows: pattern.lengthRows,
          defaultLengthRows,
          readOnly,
        },
      );
      if (!action) return;

      event.preventDefault();
      perform(action);
      setAnnouncement(describeAction(action, pattern.notes, tempo));

      // Hearing the note is most of what makes keyboard editing usable — the
      // same reason clicking a key auditions it.
      if (action.kind === "focus" || action.kind === "move" || action.kind === "add") {
        const pitch =
          action.kind === "focus"
            ? (pattern.notes.find((note) => note.id === action.noteId)?.pitch ?? null)
            : action.pitch;
        if (pitch !== null) onAudition(pitch);
      }
    },
    [pattern, activeId, snapRows, defaultLengthRows, readOnly, perform, tempo, onAudition],
  );

  return (
    <>
      <div
        role="listbox"
        // The roll's keyboard surface, by which the page sends focus here (Edit notes).
        data-roll-notes
        tabIndex={0}
        aria-label={`Notes in ${pattern.name}`}
        aria-describedby={`${listId}-help`}
        aria-activedescendant={activeId ? `${listId}-${activeId}` : undefined}
        aria-readonly={readOnly || undefined}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          if (!activeId && ordered.length > 0) setFocusedId(ordered[0].id);
        }}
        // `inset-0` over the canvas, but transparent to pointers: the surface
        // above owns the mouse, and this layer owns the keyboard.
        className="absolute inset-0 z-20 pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-retro-cyan focus-visible:ring-inset"
      >
        {pattern.notes.map((note) => (
          <NoteOption
            key={note.id}
            id={`${listId}-${note.id}`}
            note={note}
            scale={scale}
            tempo={tempo}
            isFocused={note.id === activeId}
            isSelected={selectedNoteIds.has(note.id)}
          />
        ))}
      </div>

      {/* The key map, read out when focus enters the roll. A canvas gives no
          hint of what a keyboard can do here, and this is the one place someone
          who cannot see the notes will find out. */}
      <p id={`${listId}-help`} className="sr-only">
        {readOnly
          ? "Up and down arrows move between notes. This pattern is read-only."
          : "Up and down arrows move between notes. Left and right move the note. Shift with left and right resizes it; shift with up and down transposes it. Enter adds a note after it, delete removes it."}
      </p>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

function NoteOption({
  id,
  note,
  scale,
  tempo,
  isFocused,
  isSelected,
}: {
  id: string;
  note: Note;
  scale: PianoRollScale;
  tempo: SongTempo;
  isFocused: boolean;
  isSelected: boolean;
}) {
  const rect = noteRect(note, scale);

  return (
    <div
      id={id}
      role="option"
      aria-selected={isSelected}
      aria-label={describeNote(note, tempo)}
      className={`absolute ${isFocused ? "ring-2 ring-retro-cyan ring-offset-1 ring-offset-retro-dark rounded-[2px]" : ""}`}
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
    />
  );
}
