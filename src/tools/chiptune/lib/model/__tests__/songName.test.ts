/**
 * A song's name, and how long it may be.
 *
 * The New Song page cut a name at 80 characters, the agent's rename and
 * duplicate took 100, and each place wrote its own number: a name of 90 was
 * cut in one place and kept in the next.
 */
import { chiptuneSetSong } from "@/tools/chiptune/lib/agent/editor/specs";
import { chiptuneCreateSong, chiptuneRenameSong } from "@/tools/chiptune/lib/agent/library/specs";
import { chiptuneDuplicateSong } from "@/tools/chiptune/lib/agent/duplicate";
import { SONG_NAME_MAX_LENGTH, songNameFrom } from "../songName";
import { TRACK_NAME_MAX_LENGTH, trackNameFrom } from "../trackName";

describe("a song's name", () => {
  it("may be a hundred characters", () => {
    expect(SONG_NAME_MAX_LENGTH).toBe(100);
  });

  it("is held to that, without the space around it", () => {
    expect(songNameFrom("  Night Drive ")).toBe("Night Drive");
    expect(songNameFrom("x".repeat(90))).toHaveLength(90);
    expect(songNameFrom("x".repeat(140))).toHaveLength(100);
    expect(songNameFrom("   ")).toBeNull();
  });

  it("is one length for every tool that takes one", () => {
    const limits = [chiptuneCreateSong, chiptuneDuplicateSong, chiptuneRenameSong, chiptuneSetSong].map((spec) => [
      spec.name,
      (spec.inputSchema.properties.name as { maxLength?: number }).maxLength,
    ]);

    expect(limits).toEqual([
      ["chiptune_create_song", 100],
      ["chiptune_duplicate_song", 100],
      ["chiptune_rename_song", 100],
      ["chiptune_set_song", 100],
    ]);
  });

  it("leaves a track's and a pattern's name as short as it was", () => {
    expect(TRACK_NAME_MAX_LENGTH).toBe(80);
    expect(trackNameFrom("x".repeat(140))).toHaveLength(80);
  });
});
