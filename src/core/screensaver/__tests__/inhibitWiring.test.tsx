/**
 * That the two tools which keep working without input actually hold the
 * screensaver off.
 *
 * Someone listening to a song, or watching an emulator run, is not an idle
 * page — but a mouse-based timer cannot tell the difference and would cover
 * the tool up mid-run. Both tools call `useScreensaverInhibit`, and neither
 * call was asserted anywhere: the wiring could have been deleted without a
 * test noticing.
 *
 * The tools' own suites cover what they do; this covers only that they hold
 * the key, so it reads the store rather than either tool's internals.
 */
import { readFileSync } from "node:fs";
import { act, renderHook } from "@testing-library/react";
import { useScreensaverInhibit } from "../hooks/useScreensaverInhibit";
import {
  resetScreensaverStoreForTests,
  startScreensaver,
  getScreensaverSnapshot,
} from "../lib/store";

beforeEach(resetScreensaverStoreForTests);

describe("the keys the tools hold", () => {
  it("reports the hold, which is what disarms the idle timer", () => {
    renderHook(() => useScreensaverInhibit("chiptune-playback", true));

    // The store does not refuse a start — a manual launch is always honoured.
    // What a hold does is disarm the automatic one, through the snapshot the
    // mount point reads.
    expect(getScreensaverSnapshot().inhibited).toBe(true);
    expect(getScreensaverSnapshot().inhibited).toBe(true);
  });

  it("still allows a manual launch while a key is held", () => {
    renderHook(() => useScreensaverInhibit("chiptune-playback", true));

    act(() => startScreensaver("manual"));

    expect(getScreensaverSnapshot().status).toBe("running");
  });

  it("releases as soon as the holder stops", () => {
    const { rerender } = renderHook(({ active }: { active: boolean }) =>
      useScreensaverInhibit("ide-emulator", active),
    { initialProps: { active: true } });

    rerender({ active: false });

    expect(getScreensaverSnapshot().inhibited).toBe(false);
  });

  it("releases when the holder navigates away mid-run", () => {
    const { unmount } = renderHook(() => useScreensaverInhibit("chiptune-playback", true));

    unmount();

    // A tool page left while playing would otherwise hold the screensaver off
    // for the rest of the session.
    expect(getScreensaverSnapshot().inhibited).toBe(false);
  });

  it("keeps one holder's release from freeing another's", () => {
    const playback = renderHook(() => useScreensaverInhibit("chiptune-playback", true));
    renderHook(() => useScreensaverInhibit("ide-emulator", true));

    playback.unmount();

    // Keyed rather than counted, which is exactly this case.
    expect(getScreensaverSnapshot().inhibited).toBe(true);
  });
});

describe("the call sites", () => {
  /**
   * Read straight from the source, because the wiring is a single line in each
   * tool and its absence is invisible to every other test they have.
   */
  const sources: [string, string, string][] = [
    ["chiptune playback", "src/tools/chiptune/hooks/usePlayback.ts", "chiptune-playback"],
    ["the IDE emulator", "src/tools/ide/views/Page.tsx", "ide-emulator"],
  ];

  it.each(sources)("%s holds a key", (_label, file, key) => {
    const source = readFileSync(file, "utf8");

    expect(source).toContain("useScreensaverInhibit");
    expect(source).toContain(`"${key}"`);
  });
});
