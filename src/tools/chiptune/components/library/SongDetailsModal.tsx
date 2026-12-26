"use client";

import { useState } from "react";

import { Modal, ModalActions, ModalContent, ModalHeader } from "@/core/components/Modal";
import { TagInput } from "@/core/components/TagInput";
import { textInputClasses } from "@/core/components/TextInput";
import { songDetailsFrom, type SongDetails } from "@/tools/chiptune/lib/library/songDetails";
import { SONG_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/songName";

export interface SongDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The song whose details are edited, or null when none is. */
  song: (SongDetails & { id: string }) | null;
  /** The details to lay over the song's, already held to what they may be. */
  onSave: (details: Partial<SongDetails>) => void | Promise<void>;
  isSaving?: boolean;
}

const INPUT = `w-full ${textInputClasses}`;
const LABEL = "block text-sm text-gray-300 mb-1";

/**
 * A song's details: what its library card shows and the search reads.
 *
 * The shared metadata form is a ROM's (its maker, system, chip and locale),
 * none of which a song has; this one has a song's own four.
 */
export function SongDetailsModal({ isOpen, onClose, song, onSave, isSaving = false }: SongDetailsModalProps) {
  if (!song) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" ariaLabel="Edit Metadata">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Edit Metadata</h2>
      </ModalHeader>
      {/* Keyed by the song, so the form starts from the details of the one it was opened for. */}
      <SongDetailsForm key={song.id} song={song} onSave={onSave} onClose={onClose} isSaving={isSaving} />
    </Modal>
  );
}

function SongDetailsForm({ song, onSave, onClose, isSaving }: Required<Pick<SongDetailsModalProps, "onSave" | "onClose" | "isSaving">> & { song: SongDetails }) {
  const [name, setName] = useState(song.name);
  const [description, setDescription] = useState(song.description ?? "");
  const [author, setAuthor] = useState(song.author ?? "");
  const [tags, setTags] = useState<string[]>(song.tags ?? []);

  const details = songDetailsFrom({ name, description, author, tags });

  return (
    <>
      <ModalContent>
        <div className="space-y-4">
          <div>
            <label htmlFor="song-details-name" className={LABEL}>
              Name <span className="text-retro-pink">*</span>
            </label>
            <input
              type="text"
              id="song-details-name"
              value={name}
              maxLength={SONG_NAME_MAX_LENGTH}
              onChange={(event) => setName(event.target.value)}
              className={INPUT}
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="song-details-description" className={LABEL}>
              Description
            </label>
            <textarea
              id="song-details-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional description..."
              rows={2}
              className={`${INPUT} resize-none`}
            />
          </div>
          <div>
            <label htmlFor="song-details-author" className={LABEL}>
              Author
            </label>
            <input
              type="text"
              id="song-details-author"
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              placeholder="Who wrote it?"
              className={INPUT}
            />
          </div>
          <div>
            <label htmlFor="song-details-tags-input" className={LABEL}>
              Tags
            </label>
            <TagInput tags={tags} onTagsChange={setTags} placeholder="Add tags (comma to add)" idPrefix="song-details-tags" />
            <p className="mt-1 text-xs text-gray-400">Press comma or Enter to add a tag</p>
          </div>
        </div>
      </ModalContent>
      <ModalActions
        onCancel={onClose}
        onConfirm={() => details && void onSave(details)}
        confirmLabel={isSaving ? "Saving..." : "Save"}
        confirmDisabled={details === null || isSaving}
      />
    </>
  );
}
