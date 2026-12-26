"use client";

import { useState } from "react";

import { Modal, ModalContent, ModalHeader } from "@/core/components/Modal";
import { NumberField } from "@/core/components/NumberField";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { MAX_LENGTH_BARS } from "@/tools/chiptune/lib/model/defaults";
import { SONG_NAME_MAX_LENGTH, songNameFrom } from "@/tools/chiptune/lib/model/songName";
import { NOTE_NAMES } from "@/tools/chiptune/lib/theory/pitch";
import { SCALE_LABELS, SCALE_ORDER } from "@/tools/chiptune/lib/theory/scales";
import type { ScaleId, Song, SongKey } from "@/tools/chiptune/lib/types";

export interface SongSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  song: Song;
  /** A name already held to what a name may be. */
  onRename: (name: string) => void;
  /** The song's key, or null for none. */
  onKeyChange: (key: SongKey | null) => void;
  /** In bars; 0 is as long as the arrangement. */
  onLengthBarsChange: (bars: number) => void;
  onLimiterChange: (on: boolean) => void;
}

const NO_KEY = "none";
const ROOTS = [{ value: NO_KEY, label: "No key" }, ...NOTE_NAMES.map((name, index) => ({ value: String(index), label: name }))];
const SCALES = SCALE_ORDER.map((scale) => ({ value: scale as string, label: SCALE_LABELS[scale] }));

const FIELD = "w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan transition-colors";
const LABEL = "block text-xs text-gray-400 mb-1";

/**
 * What a song is, beside its tracks: its name, the key its chords are
 * suggested in, how long it runs and whether its master is limited.
 *
 * Each setting is an edit as it is made, and one step for Undo.
 */
export function SongSettingsModal({ isOpen, onClose, song, onRename, onKeyChange, onLengthBarsChange, onLimiterChange }: SongSettingsModalProps) {
  const { key } = song;

  return (
    <Modal ariaLabel="Song Settings" isOpen={isOpen} onClose={onClose} size="md">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Song Settings</h2>
      </ModalHeader>
      <ModalContent className="p-4 space-y-4">
        {/* Keyed by the name, so a name that changes elsewhere, by Undo, is the one in the box. */}
        <NameField key={song.metadata.name} name={song.metadata.name} onRename={onRename} />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className={LABEL}>Key</span>
            <SingleSelectDropdown
              value={key ? String(key.root) : NO_KEY}
              // A song with no key yet is given a major one: the scale is chosen beside it.
              onChange={(root) => onKeyChange(root === NO_KEY ? null : { root: Number(root), scale: key?.scale ?? "major" })}
              options={ROOTS}
              preserveOrder
              ariaLabel="Key"
            />
          </div>
          <div>
            <span className={LABEL}>Scale</span>
            <SingleSelectDropdown
              value={key?.scale ?? "major"}
              onChange={(scale) => key && onKeyChange({ root: key.root, scale: scale as ScaleId })}
              options={SCALES}
              preserveOrder
              ariaLabel="Scale"
              disabled={!key}
            />
          </div>
        </div>
        <p className="text-xs text-gray-400 -mt-2">The chords the chord lane suggests are the key&apos;s, and so are the notes Snap to Key keeps to.</p>

        <div>
          <label className={LABEL} htmlFor="song-length-bars">
            Length in bars
          </label>
          <NumberField
            id="song-length-bars"
            min={0}
            max={MAX_LENGTH_BARS}
            value={song.lengthBars}
            onCommit={onLengthBarsChange}
            className={FIELD}
            aria-label="Song length in bars"
          />
          <p className="text-xs text-gray-400 mt-1">0 follows the arrangement: the song ends where its last clip does.</p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="block text-sm text-gray-200">Limiter</span>
            <span className="block text-xs text-gray-400">Holds the master back from clipping when the tracks add up past full level.</span>
          </div>
          <ToggleSwitch checked={song.master.limiter} onChange={onLimiterChange} aria-label="Limiter" />
        </div>
      </ModalContent>
    </Modal>
  );
}

/** The song's name: taken on Enter or when the box is left, and put back where nothing is typed. */
function NameField({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name);

  const commit = () => {
    const typed = songNameFrom(draft);
    if (typed && typed !== name) onRename(typed);
    else setDraft(name);
  };

  return (
    <div>
      <label className={LABEL} htmlFor="song-name">
        Name
      </label>
      <input
        id="song-name"
        type="text"
        aria-label="Song name"
        value={draft}
        maxLength={SONG_NAME_MAX_LENGTH}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
        }}
        onBlur={commit}
        className={FIELD}
      />
    </div>
  );
}
