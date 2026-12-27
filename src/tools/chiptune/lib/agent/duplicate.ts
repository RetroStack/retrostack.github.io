/**
 * Duplicating a song, for agents.
 *
 * The library and the editor both offer Duplicate, so both give an agent
 * `chiptune_duplicate_song`. The library copies any song it lists; the editor
 * copies the song it has open, with the changes it has not saved.
 *
 * @module tools/chiptune/lib/agent/duplicate
 */

import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { SONG_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/songName";

export const chiptuneDuplicateSong = defineAgentTool({
  name: "chiptune_duplicate_song",
  title: "Duplicate a song",
  description:
    "Copy a song into a new one, as Duplicate does; a built-in song must be copied to be edited. The editor copies only the song it has open, with its unsaved changes. Opens the copy unless open is false.",
  inputSchema: s.object(
    {
      id: s.string({ minLength: 1, description: "The song's id, or its exact name; in the editor, the open song's" }),
      name: s.string({ description: 'The copy\'s name (default "<name> (Copy)")', minLength: 1, maxLength: SONG_NAME_MAX_LENGTH }),
      open: s.boolean({ description: "Open the copy in the editor (default true)" }),
    },
    { required: ["id"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});
