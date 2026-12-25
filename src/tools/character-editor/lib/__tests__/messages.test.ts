/**
 * What the Character ROM Editor says where more than one place says it.
 *
 * "Please provide a name for the character set" stood written out in three
 * places and "Failed to save character set" in four, and the edit page said
 * "Could not" of a snapshot and "Failed to" of everything else. A failure is
 * "Could not <action>", with the reason after it where there is one, and a
 * save that worked names what was saved.
 */
import { BUILT_IN_READ_ONLY, NAME_REQUIRED, NO_CANVAS, SET_NOT_DELETED, SET_NOT_SAVED, SNAPSHOT, saved } from "../messages";

describe("the character editor's messages", () => {
  it("says a failure as what could not be done", () => {
    expect(SET_NOT_SAVED).toBe("Could not save the character set.");
    expect(SET_NOT_DELETED).toBe("Could not delete the character set.");
    expect(NO_CANVAS).toBe("Could not create a canvas to draw on.");
    expect([SNAPSHOT.notSaved, SNAPSHOT.notDeleted, SNAPSHOT.notRenamed]).toEqual([
      "Could not save the snapshot.",
      "Could not delete the snapshot.",
      "Could not rename the snapshot.",
    ]);
  });

  it("names what a save saved", () => {
    expect(saved("C64 US")).toBe('Saved "C64 US"');
    expect([SNAPSHOT.saved, SNAPSHOT.deleted]).toEqual(["Snapshot saved", "Snapshot deleted"]);
  });

  it("says what a set needs, not what the user should please do", () => {
    expect(NAME_REQUIRED).toBe("A character set needs a name.");
  });

  it("says a built-in set is read-only, and the way to change a copy", () => {
    expect(BUILT_IN_READ_ONLY).toBe("Built-in sets are read-only. Use 'Save As' to create a copy.");
  });
});
