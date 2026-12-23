/**
 * describeVfsError: what a person is told when the filesystem refuses.
 *
 * The refusal's own message went to the screen as it was: an id nobody had
 * seen ("No file with id …"), the browser's text for a database error, and
 * "is locked" with no word on what to do about it.
 */
import { describeVfsError, VfsError, type VfsErrorCode } from "../errors";

const FALLBACK = "That file could not be saved.";
const ID = "0b1f6c1e-7a52-4c0e-9f51-2b1d0f6c9a11";

/** One refusal of each kind, as the filesystem words it, and what the user reads. */
const CASES: Record<VfsErrorCode, { error: VfsError; says: string }> = {
  NOT_FOUND: {
    error: new VfsError("NOT_FOUND", `No file with id "${ID}".`, ID),
    says: "That file no longer exists.",
  },
  NOT_A_FOLDER: {
    error: new VfsError("NOT_A_FOLDER", '"/ROMs/boot.bin" is a file.', "/ROMs/boot.bin"),
    says: '"/ROMs/boot.bin" is a file.',
  },
  NOT_A_FILE: {
    error: new VfsError("NOT_A_FILE", '"/ROMs" is a folder.', "/ROMs"),
    says: '"/ROMs" is a folder.',
  },
  EXISTS: {
    error: new VfsError("EXISTS", '"/ROMs/boot.bin" already exists.', "/ROMs/boot.bin"),
    says: '"/ROMs/boot.bin" already exists.',
  },
  READ_ONLY: {
    error: new VfsError("READ_ONLY", '"/Built-in/c64.rom" is built-in. Save a copy to make changes.', "/Built-in/c64.rom"),
    says: '"/Built-in/c64.rom" is built-in. Save a copy to make changes.',
  },
  LOCKED: {
    error: new VfsError("LOCKED", '"/ROMs/boot.bin" is locked.', "/ROMs/boot.bin"),
    says: '"/ROMs/boot.bin" is locked. Unlock it in Files to change it.',
  },
  INVALID_NAME: {
    error: new VfsError("INVALID_NAME", "A name cannot contain a slash.", "/ROMs/a/b"),
    says: "A name cannot contain a slash.",
  },
  INVALID_PATH: {
    error: new VfsError("INVALID_PATH", "The root is a folder, not a file.", "/"),
    says: "The root is a folder, not a file.",
  },
  FOLDER_NOT_EMPTY: {
    error: new VfsError("FOLDER_NOT_EMPTY", '"/ROMs" is not empty.', "/ROMs"),
    says: '"/ROMs" is not empty.',
  },
  CYCLE: {
    error: new VfsError("CYCLE", "A folder cannot be moved inside itself.", "/ROMs"),
    says: "A folder cannot be moved inside itself.",
  },
  QUOTA_EXCEEDED: {
    error: new VfsError("QUOTA_EXCEEDED", "The quota has been exceeded.", undefined, new DOMException("The quota has been exceeded.", "QuotaExceededError")),
    says: "Browser storage is full. Free some space, then try again.",
  },
  UNAVAILABLE: {
    error: new VfsError("UNAVAILABLE", "The operation is insecure.", undefined, new DOMException("The operation is insecure.", "SecurityError")),
    says: "Browser storage is unavailable (private mode, or site data is blocked).",
  },
  BLOCKED: {
    error: new VfsError("BLOCKED", "The database upgrade is blocked."),
    says: "RetroStack is open in another tab on an older version. Close the other tabs, then reload this one.",
  },
  IO: {
    error: new VfsError("IO", "A mutation operation was attempted on a database that did not allow mutations.", undefined, new DOMException("x", "ReadOnlyError")),
    says: FALLBACK,
  },
};

describe("describeVfsError", () => {
  it.each(Object.entries(CASES))("says a sentence for %s", (_code, { error, says }) => {
    const said = describeVfsError(error, FALLBACK);

    expect(said).toBe(says);
    expect(said).toMatch(/[.)]$/);
  });

  it("never shows an id", () => {
    expect(describeVfsError(CASES.NOT_FOUND.error, FALLBACK)).not.toContain(ID);
  });

  it("names the path when it is a path that is missing, which the user can act on", () => {
    const error = new VfsError("NOT_FOUND", '"/ROMs/boot.bin" does not exist.', "/ROMs/boot.bin");

    expect(describeVfsError(error, FALLBACK)).toBe('"/ROMs/boot.bin" does not exist.');
  });

  it("never shows the browser's own words for a database error", () => {
    for (const code of ["QUOTA_EXCEEDED", "UNAVAILABLE", "BLOCKED", "IO"] as const) {
      expect(describeVfsError(CASES[code].error, FALLBACK)).not.toContain(CASES[code].error.message);
    }
  });

  it("does not say the next step twice when the refusal already gives it", () => {
    const error = new VfsError("LOCKED", '"/ROMs" holds a locked file. Unlock it in Files to change it.', "/ROMs");

    expect(describeVfsError(error, FALLBACK)).toBe('"/ROMs" holds a locked file. Unlock it in Files to change it.');
  });

  it("gives the fallback for anything that is not a filesystem refusal", () => {
    expect(describeVfsError(new TypeError("x is undefined"), FALLBACK)).toBe(FALLBACK);
    expect(describeVfsError("nope", FALLBACK)).toBe(FALLBACK);
    expect(describeVfsError(undefined, FALLBACK)).toBe(FALLBACK);
  });
});
