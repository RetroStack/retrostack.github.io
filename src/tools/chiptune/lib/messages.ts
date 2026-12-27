/**
 * What Chiptune Studio says, where more than one place says it: the pages and
 * the agent's tools take their words from here, so the same thing is said the
 * same way wherever it happens.
 *
 * @module tools/chiptune/lib/messages
 */

import { couldNot } from "@/core/lib/storage/storageErrors";

/** The way back to the song library, from every page that has one. */
export const BACK_TO_LIBRARY = "Back to Songs";

/** A built-in song was to be changed or saved. */
export const READ_ONLY_SONG = "Built-in songs are read-only. Duplicate the song to change it.";

/** A song's details were saved from the library: its Edit Metadata, or the agent's tool. */
export const SONG_DETAILS_SAVED = "Song updated";

/** The open song was saved to the library. */
export const SONG_SAVED = "Song saved";

/** A song that could not be saved, with the reason where what was thrown gives one. */
export const couldNotSave = (error?: unknown) => couldNot("save the song", error);
export const couldNotDuplicate = (error?: unknown) => couldNot("duplicate the song", error);
