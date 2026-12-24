/**
 * The name a download gets for something the user named.
 */
import { safeFileStem, toSafeFileName } from "../downloadName";

describe("toSafeFileName", () => {
  it("keeps a plain name, with each run of spaces as one dash", () => {
    expect(toSafeFileName("Neon Arcade", "wav", "song")).toBe("Neon-Arcade.wav");
    expect(toSafeFileName("Kernal   v2.1", "bin", "rom")).toBe("Kernal-v2.1.bin");
    expect(toSafeFileName("my_font-8x8", "zip", "set")).toBe("my_font-8x8.zip");
  });

  it("leaves out what a file system will not take, without leaving a gap where it was", () => {
    expect(toSafeFileName('my/song: "best"?', "wav", "song")).toBe("mysong-best.wav");
    expect(toSafeFileName("8x8 (TRS-80)", "png", "set")).toBe("8x8-TRS-80.png");
    expect(toSafeFileName("a\\b<c>d|e*f", "txt", "file")).toBe("abcdef.txt");
  });

  it("has no dash or dot at either end, so it is never hidden and never ends in two dots", () => {
    expect(toSafeFileName("  - Intro -  ", "wav", "song")).toBe("Intro.wav");
    expect(toSafeFileName("..hidden.", "txt", "file")).toBe("hidden.txt");
  });

  it("is the fallback where nothing of the name is left", () => {
    expect(toSafeFileName("///", "wav", "song")).toBe("song.wav");
    expect(toSafeFileName("   ", "mid", "song")).toBe("song.mid");
    expect(toSafeFileName("", "zip", "project")).toBe("project.zip");
    // Only Latin letters, digits, _ . and - are kept: a name in another script is the fallback.
    expect(toSafeFileName("日本語", "zip", "project")).toBe("project.zip");
  });

  it("is at most 64 characters before its extension", () => {
    expect(toSafeFileName("x".repeat(200), "wav", "song")).toBe(`${"x".repeat(64)}.wav`);
  });
});

describe("safeFileStem", () => {
  it("is the name as a file name takes it, uncut and without an extension", () => {
    expect(safeFileStem(" Lead / Bass ")).toBe("Lead-Bass");
    expect(safeFileStem("x".repeat(100))).toHaveLength(100);
    expect(safeFileStem("?")).toBe("");
  });
});
