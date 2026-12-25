/**
 * What Chiptune Studio says where more than one place says it.
 *
 * A built-in song was read-only in two wordings, and a save that failed was
 * "Failed to save song" on the page, with no reason, while the agent was
 * given the reason for the same failure.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { BACK_TO_LIBRARY, READ_ONLY_SONG, SONG_SAVED, couldNotSave } from "../messages";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/*
 * The way back to the song library had four wordings, two of them on one
 * page: "Back to library" beside "Back to Songs".
 */
describe("the way back to the songs", () => {
  it("is Back to Songs", () => {
    expect(BACK_TO_LIBRARY).toBe("Back to Songs");
  });

  it("is written only where it is defined", () => {
    const root = join(process.cwd(), "src/tools/chiptune");
    // A back link's text as a prop or a label. The agent's specs name the control in prose, which is not a link.
    const written = /(backText|backLabel|label)\s*[=:]\s*\{?\s*"Back to\b/;
    const found = sources(root)
      .filter((file) => !file.endsWith("lib/messages.ts"))
      .flatMap((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .map((line, index) => ({ line, at: `${file.slice(root.length + 1)}:${index + 1}` }))
          .filter(({ line }) => written.test(line))
          .map(({ at }) => at),
      );

    expect(found).toEqual([]);
  });
});

describe("Chiptune Studio's messages", () => {
  it("says a built-in song is read-only, and what to do about it", () => {
    expect(READ_ONLY_SONG).toBe("Built-in songs are read-only. Duplicate the song to change it.");
  });

  it("says a song was saved", () => {
    expect(SONG_SAVED).toBe("Song saved");
  });

  it("says a save failed with its reason, where there is one", () => {
    expect(couldNotSave(new Error("The storage is full"))).toBe("Could not save the song: The storage is full");
    expect(couldNotSave(new DOMException("quota", "QuotaExceededError"))).toBe("Could not save the song: Browser storage is full.");
    expect(couldNotSave()).toBe("Could not save the song.");
  });
});
