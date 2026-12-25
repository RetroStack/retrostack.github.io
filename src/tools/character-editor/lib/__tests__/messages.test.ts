/**
 * What the Character ROM Editor says where more than one place says it.
 *
 * "Please provide a name for the character set" stood written out in three
 * places and "Failed to save character set" in four, and the edit page said
 * "Could not" of a snapshot and "Failed to" of everything else. A failure is
 * "Could not <action>", with the reason after it where there is one, and a
 * save that worked names what was saved.
 */
import { charromClearHistory, charromResetSet } from "@/tools/character-editor/lib/agent/editor/specs";
import {
  BUILT_IN_READ_ONLY,
  CLEAR_HISTORY_QUESTION,
  METADATA_SAVED,
  NAME_REQUIRED,
  NO_CANVAS,
  RESET_QUESTION,
  SET_NOT_DELETED,
  SET_NOT_SAVED,
  SNAPSHOT,
  cellsSkipped,
  copiedInto,
  imported,
  noSetsLine,
  rangeHint,
  saved,
} from "../messages";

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

  it("says a built-in set is read-only, and names the action that makes a copy as the toolbar does", () => {
    // It was worded four ways, three of them naming a "Save As" the toolbar calls Save Set As.
    expect(BUILT_IN_READ_ONLY).toBe("Built-in sets are read-only. Use Save Set As to create a copy you can edit.");
  });

  it("calls a set's details its metadata, as the dialog that edits them does", () => {
    expect(METADATA_SAVED).toBe("Metadata updated");
  });

  it("says what a size or count field takes, for a value typed outside it", () => {
    expect(rangeHint("Width", 1, 16, "pixels")).toBe("Width takes 1–16 pixels.");
    expect(rangeHint("The character count", 1, 512, "characters")).toBe("The character count takes 1–512 characters.");
  });

  it("says how many of an image's cells an import leaves out", () => {
    expect(cellsSkipped(64, 256)).toBe("64 cells past the first 256 are not imported: an image import takes 256 characters at most.");
    expect(cellsSkipped(1, 256)).toBe("1 cell past the first 256 is not imported: an image import takes 256 characters at most.");
  });

  it("says what a confirmed dialog did", () => {
    expect(imported(3)).toBe("Imported 3 characters");
    expect(imported(1)).toBe("Imported 1 character");
    expect(copiedInto(1)).toBe("Copied into 1 character");
    expect(copiedInto(4)).toBe("Copied into 4 characters");
  });

  it("has one line for a list of sets with nothing in it", () => {
    expect(noSetsLine(true)).toBe("No character sets match your search");
    expect(noSetsLine(false)).toBe("No character sets available");
  });

  /*
   * The page asked "Clear History?" and the agent "Clear the history?", each
   * with its own account of what is lost; the two drifted apart. One object
   * is the question, whoever asks it.
   */
  it("asks Reset and Clear History in the agent's dialog in the words the page's dialog uses", () => {
    expect(charromResetSet.confirm!({})).toBe(RESET_QUESTION);
    expect(charromClearHistory.confirm!({})).toBe(CLEAR_HISTORY_QUESTION);
    expect(RESET_QUESTION).toEqual({
      title: "Reset to Last Saved?",
      message: "Every unsaved change and the history are discarded, and undo cannot bring them back.",
      confirmLabel: "Reset",
    });
    expect(CLEAR_HISTORY_QUESTION).toEqual({
      title: "Clear History?",
      message: "Undo and redo will have nothing to go back to.",
      confirmLabel: "Clear History",
    });
  });
});
