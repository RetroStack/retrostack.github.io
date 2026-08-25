"use client";

import { useCallback, useMemo, useState } from "react";

import { TrashIcon } from "@/core/components/icons/FileIcons";
import { PlusIcon } from "@/core/components/icons/UIIcons";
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
  onAddChord: (startRow: number, lengthRows: number, root: number, quality: ChordQuality) => void;
  onChangeChord: (chordId: string, root: number, quality: ChordQuality) => void;
  onRemoveChord: (chordId: string) => void;
  /** Play the chord so its name is not the only thing describing it. */
  onAuditionChord: (pitches: number[]) => void;
}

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
  onAddChord,
  onChangeChord,
  onRemoveChord,
  onAuditionChord,
}: ChordLaneProps) {
  const [pickerFor, setPickerFor] = useState<string | "new" | null>(null);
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
    [pickerFor, song, rowsPerBar, onAddChord, onChangeChord],
  );

  return (
    <div
      className="relative border-b border-retro-grid/30 bg-retro-navy/30"
      style={{ width, height: CHORD_LANE_HEIGHT }}
      data-testid="chord-lane"
    >
      {/* The label is `sticky`, not absolute: this lane lives inside the
          arrangement's own scroll container so the chords stay over the bars
          they name, and an absolutely positioned label would scroll away with
          them. */}
      <div className="sticky left-0 top-0 z-10 inline-flex h-full items-center gap-1 px-2 bg-retro-navy/90 backdrop-blur-sm border-r border-retro-grid/30">
        <span className="text-[10px] text-gray-400 uppercase tracking-wider">Chords</span>
        <button
          type="button"
          onClick={() => setPickerFor(pickerFor === "new" ? null : "new")}
          disabled={readOnly}
          aria-expanded={pickerFor === "new"}
          className="p-1 rounded text-gray-400 hover:text-retro-cyan hover:bg-retro-purple/30 transition-colors disabled:opacity-40"
          title="Add a chord"
        >
          <PlusIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {chords.length === 0 ? (
        <span className="ml-2 text-[10px] text-gray-500 align-middle">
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

  return (
    <div className="absolute left-2 top-full z-40 mt-1 w-[22rem] rounded-lg border border-retro-grid/50 bg-retro-navy p-3 shadow-xl">
      {suggested.length > 0 && !showAll && (
        <>
          <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-2">Fits this song</p>
          <div className="grid grid-cols-4 gap-1.5">
            {suggested.map((entry) => (
              <button
                key={`${entry.root}-${entry.quality}`}
                type="button"
                onClick={() => onChoose(entry.root, entry.quality)}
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

      {(showAll || suggested.length === 0) && <AllChords onChoose={onChoose} onHover={onHover} />}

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
          onClick={onClose}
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
      <div className="grid grid-cols-6 gap-1">
        {ROOT_NAMES.map((name, index) => (
          <button
            key={name}
            type="button"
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
