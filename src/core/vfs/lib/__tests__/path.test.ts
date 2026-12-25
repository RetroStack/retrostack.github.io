import {
  MAX_NAME_LENGTH,
  ROOT_PATH,
  assertValidName,
  basenameOf,
  extensionOf,
  foldKey,
  isValidName,
  nameProblem,
  freeFileName,
  joinPath,
  matchExtension,
  normalizePath,
  parentOf,
  splitPath,
  stripExtension,
  withExtension,
} from "../path";
import { VfsError, isVfsError } from "../errors";

describe("foldKey", () => {
  it("lowercases so two spellings of one name collide", () => {
    expect(foldKey("Songs")).toBe(foldKey("songs"));
  });

  it("normalises to NFC so a composed and decomposed name collide", () => {
    // "ö" as one code point, and as "o" + combining diaeresis.
    expect(foldKey("fön")).toBe(foldKey("fön"));
  });
});

describe("isValidName", () => {
  it.each(["font.chr", "C64 Uppercase", "a", "x".repeat(MAX_NAME_LENGTH)])(
    "accepts %p",
    (name) => {
      expect(isValidName(name)).toBe(true);
    },
  );

  it.each([
    ["", "empty"],
    [".", "the current folder"],
    ["..", "the parent folder"],
    ["a/b", "a separator"],
    ["a\\b", "a Windows separator"],
    [" leading", "leading whitespace"],
    ["trailing ", "trailing whitespace"],
    ["x".repeat(MAX_NAME_LENGTH + 1), "too long"],
  ])("rejects %p because it is %s", (name) => {
    expect(isValidName(name)).toBe(false);
  });

  it("rejects a name carrying a control character", () => {
    expect(isValidName(`bell${String.fromCharCode(7)}`)).toBe(false);
    expect(isValidName(`nul${String.fromCharCode(0)}`)).toBe(false);
    expect(isValidName(`del${String.fromCharCode(127)}`)).toBe(false);
  });
});

/*
 * Five rules, and one sentence for all of them: ".." and a name of three
 * hundred characters were each told that a name "cannot contain slashes or
 * control characters".
 */
describe("nameProblem", () => {
  it("has nothing to say about a usable name", () => {
    for (const name of ["font.chr", "My Song (2).rsong.json", "a", "x".repeat(MAX_NAME_LENGTH)]) expect(nameProblem(name)).toBeNull();
  });

  it("says which rule a name breaks, each in its own words", () => {
    expect(nameProblem("")).toBe("A name cannot be empty.");
    expect(nameProblem("x".repeat(300))).toBe("A name can be 255 characters at most; this one is 300.");
    expect(nameProblem(" intro")).toBe("A name cannot start or end with a space.");
    expect(nameProblem("intro ")).toBe("A name cannot start or end with a space.");
    expect(nameProblem("..")).toBe('".." is reserved and cannot be used as a name.');
    expect(nameProblem(".")).toBe('"." is reserved and cannot be used as a name.');
    expect(nameProblem("a/b")).toBe("A name cannot contain slashes or control characters.");
    expect(nameProblem(`bell${String.fromCharCode(7)}`)).toBe("A name cannot contain slashes or control characters.");
  });

  it("is the one rule set: a name is valid exactly when it has no problem", () => {
    for (const name of ["font.chr", "", "..", " a", "a/b", "x".repeat(256)]) expect(isValidName(name)).toBe(nameProblem(name) === null);
  });
});

describe("assertValidName", () => {
  it("refuses with the rule that was broken as its message", () => {
    expect(() => assertValidName("..")).toThrow('".." is reserved and cannot be used as a name.');
    expect(() => assertValidName("x".repeat(300))).toThrow("A name can be 255 characters at most; this one is 300.");
  });

  it("returns the name unchanged when it is usable", () => {
    expect(assertValidName("font.chr")).toBe("font.chr");
  });

  it("throws INVALID_NAME, not a bare Error, so callers can branch", () => {
    expect.assertions(2);
    try {
      assertValidName("a/b");
    } catch (error) {
      expect(isVfsError(error, "INVALID_NAME")).toBe(true);
      expect((error as VfsError).target).toBe("a/b");
    }
  });
});

describe("normalizePath", () => {
  it.each([
    ["/", "/"],
    ["/Songs", "/Songs"],
    ["/Songs/", "/Songs"],
    ["//Songs//intro.rsong.json", "/Songs/intro.rsong.json"],
    ["///", "/"],
  ])("normalises %p to %p", (input, expected) => {
    expect(normalizePath(input)).toBe(expected);
  });

  it("rejects a relative path", () => {
    expect(() => normalizePath("Songs")).toThrow(VfsError);
  });

  it("rejects traversal rather than resolving it, so a subtree cannot be escaped", () => {
    expect(() => normalizePath("/Songs/../Character ROMs")).toThrow(VfsError);
    expect(() => normalizePath("/Songs/./intro")).toThrow(VfsError);
  });
});

describe("splitPath, parentOf and basenameOf", () => {
  it("treats the root as having no segments, no parent and no basename", () => {
    expect(splitPath(ROOT_PATH)).toEqual([]);
    expect(parentOf(ROOT_PATH)).toBeNull();
    expect(basenameOf(ROOT_PATH)).toBe("");
  });

  it("puts a top-level node's parent at the root", () => {
    expect(parentOf("/Songs")).toBe("/");
    expect(basenameOf("/Songs")).toBe("Songs");
  });

  it("walks a nested path", () => {
    expect(splitPath("/Machine ROMs/trs80/rom-a.rom")).toEqual([
      "Machine ROMs",
      "trs80",
      "rom-a.rom",
    ]);
    expect(parentOf("/Machine ROMs/trs80/rom-a.rom")).toBe("/Machine ROMs/trs80");
    expect(basenameOf("/Machine ROMs/trs80/rom-a.rom")).toBe("rom-a.rom");
  });
});

describe("joinPath", () => {
  it("does not double the separator at the root", () => {
    expect(joinPath("/", "Songs")).toBe("/Songs");
  });

  it("appends below a folder", () => {
    expect(joinPath("/Songs", "intro.rsong.json")).toBe("/Songs/intro.rsong.json");
  });
});

describe("extensionOf", () => {
  it.each([
    ["font.chr", "chr"],
    ["FONT.CHR", "chr"],
    ["song.rsong.json", "json"],
    ["noextension", ""],
    [".gitignore", ""],
    ["trailingdot.", ""],
  ])("reads %p as %p", (name, expected) => {
    expect(extensionOf(name)).toBe(expected);
  });
});

describe("matchExtension", () => {
  const known = ["json", "rsong.json", "chr", "wgl.json"];

  it("prefers the longer extension, so a song is not mistaken for plain json", () => {
    expect(matchExtension("intro.rsong.json", known)).toBe("rsong.json");
    expect(matchExtension("circuit.wgl.json", known)).toBe("wgl.json");
  });

  it("still matches the short form when there is no longer one", () => {
    expect(matchExtension("data.json", known)).toBe("json");
  });

  it("is case-insensitive", () => {
    expect(matchExtension("INTRO.RSONG.JSON", known)).toBe("rsong.json");
  });

  it("returns empty when nothing matches", () => {
    expect(matchExtension("notes.txt", known)).toBe("");
  });
});

describe("withExtension and stripExtension", () => {
  it("appends when missing and leaves it alone when already present", () => {
    expect(withExtension("font", "chr")).toBe("font.chr");
    expect(withExtension("font.chr", "chr")).toBe("font.chr");
    expect(withExtension("font.CHR", "chr")).toBe("font.CHR");
  });

  it("appends nothing for an empty extension", () => {
    expect(withExtension("font", "")).toBe("font");
  });

  it("round-trips a two-part extension", () => {
    expect(stripExtension(withExtension("intro", "rsong.json"), "rsong.json")).toBe("intro");
  });

  it("strips the trailing segment when no extension is named", () => {
    expect(stripExtension("font.chr")).toBe("font");
    expect(stripExtension("noextension")).toBe("noextension");
  });
});

describe("freeFileName", () => {
  const taken = (...names: string[]) => (candidate: string) => names.includes(candidate);

  it("returns the name itself when nothing holds it", () => {
    expect(freeFileName("board.kicad.json", "kicad.json", taken())).toBe("board.kicad.json");
  });

  it("counts up before the extension until a name is free", () => {
    expect(
      freeFileName("board.kicad.json", "kicad.json", taken("board.kicad.json", "board (2).kicad.json")),
    ).toBe("board (3).kicad.json");
  });

  it("appends the counter when the name does not end in the extension", () => {
    expect(freeFileName("notes", "txt", taken("notes"))).toBe("notes (2)");
  });
});
