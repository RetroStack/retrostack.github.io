/**
 * A song's snapshots: named saves it can be taken back to.
 *
 * The store was complete and tested, and only its tests used it: the editor's
 * Snapshots action was not offered.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { makeNote, makePattern, makeSong, makeTrack } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { createMemorySnapshotStorage } from "@/tools/chiptune/lib/storage/snapshots";
import type { Song } from "@/tools/chiptune/lib/types";
import { useSongSnapshots } from "../useSongSnapshots";

function song(bpm = 120): Song {
  const pattern = makePattern({ id: "p1", notes: [makeNote({ id: "n1" }), makeNote({ id: "n2", startRow: 4 })] });
  const base = makeSong({ metadata: { id: "tune", name: "Tune", createdAt: 0, updatedAt: 0 }, tracks: [makeTrack({ id: "t1" })], patterns: { p1: pattern } });
  return { ...base, tempo: { ...base.tempo, bpm } };
}

async function mount(songId: string | null = "tune") {
  const storage = createMemorySnapshotStorage();
  const hook = renderHook(({ id }: { id: string | null }) => useSongSnapshots(id, { storage }), { initialProps: { id: songId } });
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return { storage, hook, now: () => hook.result.current };
}

describe("useSongSnapshots", () => {
  it("saves the song under a name, with what a list shows of it", async () => {
    const { now } = await mount();

    let saved = false;
    await act(async () => {
      saved = await now().createSnapshot("Before the bridge", song());
    });

    expect(saved).toBe(true);
    expect(now().snapshots).toHaveLength(1);
    expect(now().snapshots[0]).toMatchObject({ name: "Before the bridge", songId: "tune", trackCount: 1, noteCount: 2 });
    expect(now().count).toBe(1);
  });

  it("gives the song back as it was saved, whatever has been done to it since", async () => {
    const { now } = await mount();
    await act(async () => {
      await now().createSnapshot("At 120", song(120));
    });

    let restored: Song | null = null;
    await act(async () => {
      restored = await now().restoreSnapshot(now().snapshots[0].id);
    });

    expect((restored as Song | null)?.tempo.bpm).toBe(120);
  });

  it("gives nothing for a snapshot that is not there, and says why", async () => {
    const { now } = await mount();

    let restored: Song | null = song();
    await act(async () => {
      restored = await now().restoreSnapshot("no-such-snapshot");
    });

    expect(restored).toBeNull();
    expect(now().lastActionError()).not.toBeNull();
  });

  it("renames and deletes a snapshot, and deletes them all", async () => {
    const { now } = await mount();
    await act(async () => {
      await now().createSnapshot("One", song());
      await now().createSnapshot("Two", song());
    });
    const one = now().snapshots.find((snapshot) => snapshot.name === "One")!;

    await act(async () => {
      expect(await now().renameSnapshot(one.id, "First")).toBe(true);
    });
    expect(now().snapshots.map((snapshot) => snapshot.name).sort()).toEqual(["First", "Two"]);

    await act(async () => {
      expect(await now().deleteSnapshot(one.id)).toBe(true);
    });
    expect(now().snapshots.map((snapshot) => snapshot.name)).toEqual(["Two"]);

    await act(async () => {
      expect(await now().deleteAllSnapshots()).toBe(true);
    });
    expect(now().snapshots).toEqual([]);
  });

  it("keeps as many as the store keeps, and says so when it is full", async () => {
    const { now } = await mount();
    await act(async () => {
      for (let i = 0; i < now().maxSnapshots; i++) await now().createSnapshot(`Take ${i + 1}`, song());
    });
    expect(now().isAtCapacity).toBe(true);

    let saved = true;
    await act(async () => {
      saved = await now().createSnapshot("One too many", song());
    });

    expect(saved).toBe(false);
    expect(now().count).toBe(now().maxSnapshots);
  });

  it("lists each song's own, and none where there is no song", async () => {
    const { storage, hook, now } = await mount();
    await act(async () => {
      await now().createSnapshot("Mine", song());
    });

    hook.rerender({ id: "another" });
    await waitFor(() => expect(now().snapshots).toEqual([]));
    hook.rerender({ id: null });
    await act(async () => {
      expect(await now().createSnapshot("Nowhere", song())).toBe(false);
    });

    expect(await storage.getForSong("tune")).toHaveLength(1);
    expect(await storage.getForSong("another")).toEqual([]);
  });
});
