"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutsideClick } from "@/core/hooks/useOutsideClick";

import { TrashIcon } from "@/core/components/icons/FileIcons";
import { PlusIcon } from "@/core/components/icons/ActionIcons";
import { rowToX, type ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { labelOf, nextChordSlot, sortedChords, stampPitches } from "@/tools/chiptune/lib/model/chordTrack";
import { rowsPerBarOf } from "@/tools/chiptune/lib/model/position";
import { commonChords, CHORD_ORDER, chordLabel } from "@/tools/chiptune/lib/theory/chords";
import type { ChordEvent, ChordQuality, Song } from "@/tools/chiptune/lib/types";

export interface ChordLaneProps {
  song: Song;
  scale: ArrangementScale;
  /** The timeline's full width, so the lane scrolls in step with the clips. */
  width: number;
  readOnly: boolean;
  /**
   * Whether the picker for a *new* chord is open.
   *
   * Owned by the page rather than the lane, because the button that opens it
   * lives in the track rail — see `ChordRailHeader`.
   */
  isAdding: boolean;
  onAddingChange: (adding: boolean) => void;
  onAddChord: (startRow: number, lengthRows: number, root: number, quality: ChordQuality) => void;
  onChangeChord: (chordId: string, root: number, quality: ChordQuality) => void;
  onRemoveChord: (chordId: string) => void;
  /** Play the chord so its name is not the only thing describing it. */
  onAuditionChord: (pitches: number[]) => void;
}

/**
 * The lane's label and its add button, for the track rail's top row.
 *
 * These sit in the rail rather than over the timeline. A label pinned inside the
 * scroll container covered the first bar, so the first chord anyone added — which
 * `nextChordSlot` puts at row 0 — was drawn underneath it and looked like
 * nothing had happened. The rail is where every other row label already lives.
 */
export function ChordRailHeader({
  readOnly,
  isAdding,
  onAddingChange,
  hasChords = false,
  onClear,
}: {
  readOnly: boolean;
  isAdding: boolean;
  onAddingChange: (adding: boolean) => void;
  /** Whether the lane holds a chord: Clear is offered only where there is one to clear. */
  hasChords?: boolean;
  /** Take every chord off the lane, in one step. */
  onClear?: () => void;
}) {
  return (
    <div className="flex h-full items-center justify-between px-3">
      <span className="text-[10px] text-gray-400 uppercase tracking-wider">Chords</span>
      {onClear && hasChords && !readOnly && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear All Chords"
          title="Clear all chords"
          className="ml-auto mr-1 px-1 py-0.5 rounded text-[10px] text-gray-400 hover:text-retro-cyan hover:bg-retro-purple/30 transition-colors"
        >
          Clear
        </button>
      )}
      <button
        type="button"
        onClick={() => onAddingChange(!isAdding)}
        disabled={readOnly}
        aria-expanded={isAdding}
        {...PICKER_OPENER}
        className="p-1 rounded text-gray-400 hover:text-retro-cyan hover:bg-retro-purple/30 transition-colors disabled:opacity-40"
        title="Add a chord"
      >
        <PlusIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/**
 * What marks a button that opens the picker: a chord in the lane, or the add
 * button in the rail. A press on one is its own to answer, not a press outside
 * the picker, and the one that is open is where the focus goes back to.
 */
const PICKER_OPENER = { "data-chord-picker-opener": "" };
const PICKER_OPENER_SELECTOR = "[data-chord-picker-opener]";

/** The octave a stamped or auditioned chord is voiced in. Middle of the roll. */
const CHORD_OCTAVE = 4;

/** Height of the lane, shared with the track rail's top spacer. */
export const CHORD_LANE_HEIGHT = 36;

/**
 * A lane of chords above the arrangement.
 *
 * Scale lock stops you playing a note outside the key. It does not stop you
 * playing a note that is in the key and still wrong over the chord you are on,
 * which is most of the ways a beginner's melody goes sour — so this is the
 * bigger of the two can't-sound-wrong levers, and the roll's dimming follows
 * whatever is here rather than one global scale.
 *
 * Chords are named, not spelled: someone who does not read music can pick "F"
 * from a palette of what fits the key, hear it, and never think about which
 * three notes that is.
 */
export function ChordLane({
  song,
  scale,
  width,
  readOnly,
  isAdding,
  onAddingChange,
  onAddChord,
  onChangeChord,
  onRemoveChord,
  onAuditionChord,
}: ChordLaneProps) {
  const [editingChordId, setEditingChordId] = useState<string | null>(null);
  const pickerFor = isAdding ? "new" : editingChordId;
  const setPickerFor = useCallback(
    (next: string | "new" | null) => {
      onAddingChange(next === "new");
      setEditingChordId(next === "new" ? null : next);
    },
    [onAddingChange],
  );
  const chords = useMemo(() => sortedChords(song), [song]);
  const rowsPerBar = rowsPerBarOf(song.tempo);

  const audition = useCallback(
    (root: number, quality: ChordQuality) =>
      onAuditionChord(stampPitches({ id: "", startRow: 0, lengthRows: 0, root, quality }, CHORD_OCTAVE)),
    [onAuditionChord],
  );

  const choose = useCallback(
    (root: number, quality: ChordQuality) => {
      if (pickerFor === "new") {
        const slot = nextChordSlot(song, rowsPerBar);
        onAddChord(slot.startRow, slot.lengthRows, root, quality);
      } else if (pickerFor) {
        onChangeChord(pickerFor, root, quality);
      }
      setPickerFor(null);
    },
    [pickerFor, song, rowsPerBar, onAddChord, onChangeChord, setPickerFor],
  );

  return (
    <div
      className="relative border-b border-retro-grid/30 bg-retro-navy/30"
      style={{ width, height: CHORD_LANE_HEIGHT }}
      data-testid="chord-lane"
    >
      {/* The clip is on an inner layer so it bounds the lane's own content
          without also cutting off the picker, which opens below the lane. */}
      <div className="absolute inset-0 overflow-hidden">
        {chords.length === 0 ? (
          // Absolute and `nowrap`, not in the flow: the lane is as wide as the
          // song and only 36px tall, so on a short song this sentence used to
          // wrap to three lines and print itself over the bar numbers and the
          // first clip. Clipping truncates it instead.
          <span className="pointer-events-none absolute left-3 top-0 flex h-full items-center whitespace-nowrap text-[10px] text-gray-500">
            Add chords here and the piano roll will show you which notes fit each one.
          </span>
        ) : (
          chords.map((chord) => (
            <ChordBlock
              key={chord.id}
              chord={chord}
              scale={scale}
              readOnly={readOnly}
              isOpen={pickerFor === chord.id}
              onOpen={() => setPickerFor(pickerFor === chord.id ? null : chord.id)}
              onRemove={() => onRemoveChord(chord.id)}
              onAudition={() => audition(chord.root, chord.quality)}
            />
          ))
        )}
      </div>

      {pickerFor && (
        <ChordPicker song={song} onChoose={choose} onHover={audition} onClose={() => setPickerFor(null)} />
      )}
    </div>
  );
}

function ChordBlock({
  chord,
  scale,
  readOnly,
  isOpen,
  onOpen,
  onRemove,
  onAudition,
}: {
  chord: ChordEvent;
  scale: ArrangementScale;
  readOnly: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onRemove: () => void;
  onAudition: () => void;
}) {
  return (
    <div
      className="absolute top-1 bottom-1 flex items-center"
      style={{ left: rowToX(chord.startRow, scale), width: Math.max(28, rowToX(chord.lengthRows, scale) - 2) }}
    >
      <button
        type="button"
        onClick={onOpen}
        onMouseEnter={onAudition}
        disabled={readOnly}
        aria-expanded={isOpen}
        {...PICKER_OPENER}
        className={`h-full w-full px-2 rounded text-left font-mono text-xs transition-colors ${
          isOpen
            ? "bg-retro-violet/40 text-white ring-2 ring-retro-cyan"
            : "bg-retro-violet/25 text-retro-cyan hover:bg-retro-violet/40"
        } disabled:cursor-default`}
      >
        {labelOf(chord)}
      </button>

      {!readOnly && (
        <button
          type="button"
          onClick={onRemove}
          className="absolute right-0.5 top-0.5 p-0.5 rounded text-gray-500 hover:text-red-400 transition-colors"
          title={`Remove ${labelOf(chord)}`}
        >
          <TrashIcon className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

/**
 * What to put here.
 *
 * The chords that fit the song's key come first and are labelled with their
 * roman numeral, because "the I, the IV and the V" is the one piece of theory
 * worth handing someone: those three carry most popular music between them.
 * Everything else is behind "any chord", so the common case is not buried in a
 * grid of seventy-two buttons.
 */
function ChordPicker({
  song,
  onChoose,
  onHover,
  onClose,
}: {
  song: Song;
  onChoose: (root: number, quality: ChordQuality) => void;
  onHover: (root: number, quality: ChordQuality) => void;
  onClose: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const suggested = useMemo(() => (song.key ? commonChords(song.key) : []), [song.key]);

  // A press anywhere else closes the picker. Escape on the page does too, when the focus is on the opener.
  const pickerRef = useOutsideClick<HTMLDivElement>(onClose, true, { ignore: PICKER_OPENER_SELECTOR });

  // The focus goes into the picker when it opens, so that it can be used and left by keyboard.
  useEffect(() => {
    pickerRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [pickerRef]);

  /** Done from inside the picker: the focus goes back to the button that opened it. */
  const leave = (done: () => void) => {
    const opener = document.querySelector<HTMLElement>(`${PICKER_OPENER_SELECTOR}[aria-expanded="true"]`);
    done();
    opener?.focus();
  };
  const choose = (root: number, quality: ChordQuality) => leave(() => onChoose(root, quality));

  return (
    <div
      ref={pickerRef}
      role="dialog"
      aria-label="Choose a Chord"
      className="absolute left-2 top-full z-40 mt-1 w-[22rem] rounded-lg border border-retro-grid/50 bg-retro-navy p-3 shadow-xl"
      onKeyDown={(event) => {
        // Escape here closes the picker and goes no further: on the page it stops the song.
        if (event.key !== "Escape") return;
        event.stopPropagation();
        leave(onClose);
      }}
    >
      {suggested.length > 0 && !showAll && (
        <>
          <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Fits this song</p>
          <div className="grid grid-cols-4 gap-1.5">
            {suggested.map((entry) => (
              <button
                key={`${entry.root}-${entry.quality}`}
                type="button"
                onClick={() => choose(entry.root, entry.quality)}
                onMouseEnter={() => onHover(entry.root, entry.quality)}
                className="rounded bg-retro-purple/30 px-2 py-1.5 text-center transition-colors hover:bg-retro-purple/50"
              >
                <span className="block font-mono text-xs text-retro-cyan">
                  {chordLabel(entry.root, entry.quality)}
                </span>
                <span className="block text-[8px] text-gray-400">{entry.numeral}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {(showAll || suggested.length === 0) && <AllChords onChoose={choose} onHover={onHover} />}

      <div className="mt-3 flex items-center justify-between">
        {suggested.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="text-[10px] text-gray-400 hover:text-retro-cyan transition-colors"
          >
            {showAll ? "Just the ones that fit" : "Any chord"}
          </button>
        )}
        <button
          type="button"
          onClick={() => leave(onClose)}
          className="ml-auto text-[10px] text-gray-400 hover:text-gray-200 transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
}

const ROOT_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function AllChords({
  onChoose,
  onHover,
}: {
  onChoose: (root: number, quality: ChordQuality) => void;
  onHover: (root: number, quality: ChordQuality) => void;
}) {
  const [root, setRoot] = useState(0);

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Root" className="grid grid-cols-6 gap-1">
        {ROOT_NAMES.map((name, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={root === index}
            onClick={() => setRoot(index)}
            className={`rounded px-1 py-1 font-mono text-[10px] transition-colors ${
              root === index ? "bg-retro-cyan/20 text-retro-cyan" : "text-gray-400 hover:bg-retro-purple/30"
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1">
        {CHORD_ORDER.map((quality) => (
          <button
            key={quality}
            type="button"
            onClick={() => onChoose(root, quality)}
            onMouseEnter={() => onHover(root, quality)}
            className="rounded bg-retro-purple/30 px-2 py-1.5 font-mono text-xs text-retro-cyan transition-colors hover:bg-retro-purple/50"
          >
            {chordLabel(root, quality)}
          </button>
        ))}
      </div>
    </div>
  );
}
