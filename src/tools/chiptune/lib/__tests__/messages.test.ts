/**
 * What Chiptune Studio says where more than one place says it.
 *
 * A built-in song was read-only in two wordings, and a save that failed was
 * "Failed to save song" on the page, with no reason, while the agent was
 * given the reason for the same failure.
 */
import { READ_ONLY_SONG, SONG_SAVED, couldNotSave } from "../messages";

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
