/** @jest-environment node */
/**
 * Where an import says its project came from.
 *
 * The manifest of pinned projects records each one's licence, and the
 * importer dropped it on the way to the bundle, so nothing could show it.
 */
import { importSource, pinnedImportArgs } from "../importSource";

const PINNED = { id: "rev-g", repository: "RetroStack/TRS-80-Model-I-G-E1", commit: "4f668f433abf0a06fecc2df054064d2e61a5aa2a", folder: "KiCAD", license: "MIT" };

describe("importSource", () => {
  it("is the folder's name for a folder that came from no repository", () => {
    expect(importSource("/work/boards/My Keyboard", [])).toEqual({ kind: "directory", name: "My Keyboard" });
    // A licence is a repository's, at a commit: a folder has none to record.
    expect(importSource("/work/boards/My Keyboard", ["--license", "MIT"])).toEqual({ kind: "directory", name: "My Keyboard" });
  });

  it("is the repository, its commit and the folder inside it", () => {
    expect(importSource("x", ["--repository", "a/b", "--commit", "0123abc", "--path", "KiCAD"])).toEqual({ kind: "git", repository: "a/b", commit: "0123abc", path: "KiCAD" });
    expect(importSource("x", ["--repository", "a/b", "--commit", "0123abc"])).toEqual({ kind: "git", repository: "a/b", commit: "0123abc", path: "" });
    expect(() => importSource("x", ["--repository", "a/b"])).toThrow("--repository needs --commit");
  });

  it("records the licence the repository gives the design under", () => {
    expect(importSource("x", ["--repository", "a/b", "--commit", "0123abc", "--path", "KiCAD", "--license", "CC-BY-SA-4.0"])).toEqual({
      kind: "git",
      repository: "a/b",
      commit: "0123abc",
      path: "KiCAD",
      license: "CC-BY-SA-4.0",
    });
  });

  it("refuses a licence that is no SPDX expression, rather than publish whatever was typed", () => {
    expect(() => importSource("x", ["--repository", "a/b", "--commit", "0123abc", "--license", "see the README, mostly free"])).toThrow(
      '--license takes an SPDX expression such as "MIT" or "CC-BY-SA-4.0"',
    );
  });
});

describe("pinnedImportArgs", () => {
  it("hands a pinned project's licence on to the import, with where it was pinned", () => {
    expect(importSource("anywhere", pinnedImportArgs(PINNED))).toEqual({
      kind: "git",
      repository: "RetroStack/TRS-80-Model-I-G-E1",
      commit: "4f668f433abf0a06fecc2df054064d2e61a5aa2a",
      path: "KiCAD",
      license: "MIT",
    });
    expect(pinnedImportArgs(PINNED).slice(0, 2)).toEqual(["--id", "rev-g"]);
  });
});
