import { couldNotItem, ITEM_MESSAGES } from "@/core/library/lib/messages";
import { VfsError } from "@/core/vfs/lib/errors";

/**
 * One wording for what was done to an item, wherever it is said: the library
 * pages said "Character set deleted" and Files "Deleted song.json".
 */
describe("what is said after acting on an item", () => {
  it("puts the event first and the name in quotes", () => {
    expect(ITEM_MESSAGES.deleted("song.json")).toBe('Deleted "song.json"');
    expect(ITEM_MESSAGES.renamedTo("Neon Night")).toBe('Renamed to "Neon Night"');
    expect(ITEM_MESSAGES.duplicated("PET")).toBe('Duplicated "PET"');
    expect(ITEM_MESSAGES.created("Drafts")).toBe('Created "Drafts"');
    expect(ITEM_MESSAGES.downloaded("boot.bin")).toBe('Downloaded "boot.bin"');
  });

  it("counts several, with the word for one where there is one", () => {
    expect(ITEM_MESSAGES.deletedMany(3, "song")).toBe("Deleted 3 songs");
    expect(ITEM_MESSAGES.deletedMany(1, "character set")).toBe("Deleted 1 character set");
    expect(ITEM_MESSAGES.deletedMany(2, "library", "libraries")).toBe("Deleted 2 libraries");
  });
});

describe("why an action on an item could not be done", () => {
  it("says a file system refusal as Files says it", () => {
    const locked = new VfsError("LOCKED", '"a.json" is locked.', "/a.json");

    expect(couldNotItem('delete "a"', locked)).toMatch(/^Could not delete "a": "a\.json" is locked\. Unlock it/);
    expect(couldNotItem('rename "a"', new VfsError("QUOTA_EXCEEDED", "quota"))).toBe(
      'Could not rename "a": Browser storage is full. Free some space, then try again.',
    );
  });

  it("finds a refusal carried as the cause", () => {
    const wrapped = new Error("Failed to delete document", { cause: new VfsError("UNAVAILABLE", "closed") });

    expect(couldNotItem('delete "a"', wrapped)).toMatch(/^Could not delete "a": Browser storage is unavailable/);
  });

  it("says anything else as it was thrown, and nothing where there is nothing to say", () => {
    expect(couldNotItem('pin "a"', new Error("no"))).toBe('Could not pin "a": no');
    expect(couldNotItem('delete "a"', new VfsError("IO", "UnknownError"))).toBe('Could not delete "a".');
  });
});
