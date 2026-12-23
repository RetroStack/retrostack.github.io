/**
 * Chiptune Studio's snapshot store, held to the contract every tool's is.
 *
 * It was the odd one out: no limit on a song's snapshots, a rename of a
 * missing snapshot that said nothing, and a save that did nothing at all,
 * silently, where there was no database.
 */
import { describeSnapshotStorage } from "@/core/lib/storage/__tests__/snapshotConformance";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { createMemorySnapshotStorage, createSongSnapshot, songSnapshotStorage } from "../snapshots";

const make = (songId: string, name: string, createdAt: number) => ({ ...createSongSnapshot(songId, name, audibleSong()), createdAt });

describeSnapshotStorage("Chiptune Studio's snapshot store", { storage: songSnapshotStorage, make, entityNoun: "song" });

describeSnapshotStorage("Chiptune Studio's snapshot store in memory", { storage: createMemorySnapshotStorage(), make, entityNoun: "song" });

describe("Chiptune Studio's own names for it", () => {
  it("lists and clears by song", async () => {
    const songId = `song-${Math.random()}`;
    await songSnapshotStorage.save(make(songId, "One", 1_000));

    expect(await songSnapshotStorage.getForSong(songId)).toHaveLength(1);
    await songSnapshotStorage.deleteAllForSong(songId);
    expect(await songSnapshotStorage.getForSong(songId)).toEqual([]);
  });
});
