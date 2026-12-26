/**
 * The voices meter and the lit keys, followed from the playing position.
 */
import { act, renderHook } from "@testing-library/react";
import { makeClip, makeNote, makePattern, makeSong, makeTrack } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { useSoundingNow } from "../useSoundingNow";

const SONG = makeSong({
  tracks: [
    makeTrack({ id: "lead", clips: [makeClip("melody", { id: "c1", startRow: 0 })] }),
    makeTrack({ id: "bass", clips: [makeClip("line", { id: "c2", startRow: 4 })] }),
  ],
  patterns: {
    melody: makePattern({
      id: "melody",
      lengthRows: 8,
      notes: [makeNote({ id: "a", startRow: 0, lengthRows: 2, pitch: 60 }), makeNote({ id: "b", startRow: 0, lengthRows: 4, pitch: 64 }), makeNote({ id: "c", startRow: 4, lengthRows: 4, pitch: 67 })],
    }),
    line: makePattern({ id: "line", lengthRows: 4, notes: [makeNote({ id: "d", startRow: 0, lengthRows: 4, pitch: 36 })] }),
  },
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** One frame of the browser's animation clock. */
const frame = () => act(() => jest.advanceTimersByTime(20));

function following(start: { row: number; isPlaying: boolean; clipId?: string | null }) {
  const position = { row: start.row };
  let renders = 0;
  const hook = renderHook(
    ({ isPlaying, clipId }: { isPlaying: boolean; clipId: string | null }) => {
      renders++;
      return useSoundingNow({ song: SONG, clipId, getPositionRow: () => position.row, isPlaying });
    },
    { initialProps: { isPlaying: start.isPlaying, clipId: start.clipId === undefined ? "c1" : start.clipId } },
  );
  return { position, hook, renders: () => renders, now: () => ({ voices: hook.result.current.voicesInUse, pitches: [...hook.result.current.activePitches] }) };
}

describe("useSoundingNow", () => {
  it("says what each track is holding, and which keys of the open clip, as the position moves", () => {
    const { position, now } = following({ row: 0, isPlaying: true });
    frame();
    expect(now()).toEqual({ voices: { lead: 2, bass: 0 }, pitches: [60, 64] });

    position.row = 2.5;
    frame();
    expect(now()).toEqual({ voices: { lead: 1, bass: 0 }, pitches: [64] });

    position.row = 5;
    frame();
    expect(now()).toEqual({ voices: { lead: 1, bass: 1 }, pitches: [67] });
  });

  it("lights the keys of the clip that is open, not another's", () => {
    const { now, hook } = following({ row: 5, isPlaying: true, clipId: "c2" });
    frame();
    expect(now().pitches).toEqual([36]);

    hook.rerender({ isPlaying: true, clipId: null });
    frame();
    expect(now()).toEqual({ voices: { lead: 1, bass: 1 }, pitches: [] });
  });

  it("holds nothing while the song is not playing: a stopped position sounds no note", () => {
    const { now, hook } = following({ row: 0, isPlaying: false });
    frame();
    expect(now()).toEqual({ voices: { lead: 0, bass: 0 }, pitches: [] });

    hook.rerender({ isPlaying: true, clipId: "c1" });
    frame();
    expect(now().voices).toEqual({ lead: 2, bass: 0 });

    hook.rerender({ isPlaying: false, clipId: "c1" });
    frame();
    expect(now()).toEqual({ voices: { lead: 0, bass: 0 }, pitches: [] });
  });

  it("renders again only when what it says changes, not on every frame", () => {
    const { position, renders, now } = following({ row: 0, isPlaying: true });
    frame();
    const settled = renders();
    const held = now();

    // Thirty frames inside the same two notes.
    for (let i = 0; i < 30; i++) {
      position.row = 0.05 * i;
      frame();
    }

    expect(renders()).toBe(settled);
    expect(now()).toEqual(held);
  });

  it("says nothing with no song", () => {
    const { result } = renderHook(() => useSoundingNow({ song: null, clipId: null, getPositionRow: () => 0, isPlaying: true }));
    frame();

    expect(result.current.voicesInUse).toEqual({});
    expect([...result.current.activePitches]).toEqual([]);
  });
});
