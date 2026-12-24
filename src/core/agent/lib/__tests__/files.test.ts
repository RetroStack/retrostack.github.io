import {
  fileOutput,
  MAX_FILE_INPUT_BYTES,
  MAX_INLINE_BYTES,
  pageText,
  readFileArgument,
  TEXT_PAGE_CHARS,
  textOutput,
  asFile,
} from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { sha256Hex } from "@/core/lib/checksum";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";

const bytes = (...values: number[]) => new Uint8Array(values);

describe("readFileArgument", () => {
  it("decodes base64, keeping the name it was given", async () => {
    await expect(readFileArgument({ name: "rom.bin", base64: "AAH/" })).resolves.toEqual({ name: "rom.bin", bytes: bytes(0, 1, 255) });
  });

  it("accepts base64 as a data URL or wrapped across lines", async () => {
    await expect(readFileArgument({ base64: "data:application/octet-stream;base64,AAH/" })).resolves.toEqual({ name: "file", bytes: bytes(0, 1, 255) });
    await expect(readFileArgument({ base64: "AA\nH/" })).resolves.toMatchObject({ bytes: bytes(0, 1, 255) });
  });

  it("refuses base64 that is not base64", async () => {
    await expect(readFileArgument({ base64: "not base64!" })).rejects.toEqual(new AgentToolError("invalid-input", "base64 is not valid base64."));
    await expect(readFileArgument({ base64: "AAAAA" })).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("encodes text as UTF-8", async () => {
    await expect(readFileArgument({ name: "a.asm", text: "LD A,é" })).resolves.toEqual({
      name: "a.asm",
      bytes: new TextEncoder().encode("LD A,é"),
    });
  });

  it("reads a path from Files, taking the file's own name unless one is given", async () => {
    const fs = await createMemoryFileSystem();
    await fs.writeFile("/ROMs/font.bin", { encoding: "bytes", data: bytes(1, 2, 3) }, { createParents: true });
    await fs.writeFile("/Notes/a.txt", { encoding: "text", data: "hi" }, { createParents: true });
    await fs.writeFile("/Data/song.json", { encoding: "json", data: { a: 1 } }, { createParents: true });
    const openFileSystem = async () => fs;
    await expect(readFileArgument({ path: "/ROMs/font.bin" }, { openFileSystem })).resolves.toEqual({ name: "font.bin", bytes: bytes(1, 2, 3) });
    await expect(readFileArgument({ path: "/Notes/a.txt", name: "b.txt" }, { openFileSystem })).resolves.toEqual({
      name: "b.txt",
      bytes: new TextEncoder().encode("hi"),
    });
    await expect(readFileArgument({ path: "/Data/song.json" }, { openFileSystem })).resolves.toEqual({
      name: "song.json",
      bytes: new TextEncoder().encode('{"a":1}'),
    });
    await expect(readFileArgument({ path: "/ROMs/missing.bin" }, { openFileSystem })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("refuses a file from Files that is over the limit by its recorded size, without reading it", async () => {
    // The whole file was read into memory first, and measured afterwards.
    const fs = await createMemoryFileSystem();
    await fs.writeFile("/ROMs/huge.bin", { encoding: "bytes", data: new Uint8Array(MAX_FILE_INPUT_BYTES + 1) }, { createParents: true });
    const read = jest.spyOn(fs, "readFile");

    await expect(readFileArgument({ path: "/ROMs/huge.bin" }, { openFileSystem: async () => fs })).rejects.toMatchObject({ code: "too-large" });
    expect(read).not.toHaveBeenCalled();
  });

  it("wants exactly one source, and says which it got", async () => {
    await expect(readFileArgument({ name: "a" })).rejects.toEqual(new AgentToolError("invalid-input", "Give exactly one of base64, text or path, not none."));
    await expect(readFileArgument({ text: "a", path: "/a" })).rejects.toEqual(
      new AgentToolError("invalid-input", "Give exactly one of base64, text or path, not text and path."),
    );
  });

  it("refuses a file over 16 MB before decoding it", async () => {
    const tooLong = "A".repeat(4 * Math.ceil((MAX_FILE_INPUT_BYTES + 3) / 3));
    await expect(readFileArgument({ base64: tooLong })).rejects.toEqual(new AgentToolError("too-large", "The file is over 16 MB."));
    await expect(readFileArgument({ text: "a".repeat(MAX_FILE_INPUT_BYTES + 1) })).rejects.toMatchObject({ code: "too-large" });
  });
});

describe("pageText", () => {
  it("returns a page and where the next one starts", () => {
    expect(pageText("abcdef", { limit: 4 })).toEqual({ text: "abcd", offset: 0, total: 6, nextOffset: 4 });
    expect(pageText("abcdef", { offset: 4, limit: 4 })).toEqual({ text: "ef", offset: 4, total: 6, nextOffset: null });
  });

  it("returns nothing past the end", () => {
    expect(pageText("abc", { offset: 10 })).toEqual({ text: "", offset: 3, total: 3, nextOffset: null });
  });

  it("caps a page at 64 KB whatever the limit", () => {
    const page = pageText("x".repeat(TEXT_PAGE_CHARS + 10), { limit: TEXT_PAGE_CHARS * 2 });
    expect(page.text).toHaveLength(TEXT_PAGE_CHARS);
    expect(page.nextOffset).toBe(TEXT_PAGE_CHARS);
  });

  it("never splits a character outside the Basic Multilingual Plane", () => {
    const text = "ab🎹cd";
    expect(pageText(text, { limit: 3 })).toEqual({ text: "ab", offset: 0, total: 6, nextOffset: 2 });
    expect(pageText(text, { offset: 2, limit: 3 })).toEqual({ text: "🎹c", offset: 2, total: 6, nextOffset: 5 });
  });
});

describe("fileOutput", () => {
  it("returns a small file inline with its hash", async () => {
    const download = jest.fn();
    await expect(fileOutput(bytes(0, 1, 255), { name: "rom.bin" }, { download })).resolves.toEqual({
      name: "rom.bin",
      size: 3,
      sha256: await sha256Hex(bytes(0, 1, 255)),
      base64: "AAH/",
      downloaded: false,
    });
    expect(download).not.toHaveBeenCalled();
  });

  it("saves the file when asked, instead of returning it", async () => {
    const download = jest.fn();
    const out = await fileOutput(bytes(1, 2), { name: "out.bin", type: "application/x-binary", download: true }, { download });
    expect(out).toEqual({ name: "out.bin", size: 2, sha256: await sha256Hex(bytes(1, 2)), downloaded: true });
    const [blob, name] = download.mock.calls[0] as [Blob, string];
    expect(name).toBe("out.bin");
    expect(blob.type).toBe("application/x-binary");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes(1, 2));
  });

  it("describes a large file it was not asked to save, saying how to get it", async () => {
    const download = jest.fn();
    const out = await fileOutput(new Uint8Array(MAX_INLINE_BYTES + 1), { name: "big.bin" }, { download });
    expect(out).toEqual({
      name: "big.bin",
      size: MAX_INLINE_BYTES + 1,
      sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      downloaded: false,
      note: "Too large to return inline (over 64 KB). Call again with download: true to save it.",
    });
    expect(download).not.toHaveBeenCalled();
  });

  it("returns a file of exactly 64 KB inline", async () => {
    const out = await fileOutput(new Uint8Array(MAX_INLINE_BYTES), { name: "edge.bin" }, { download: jest.fn() });
    expect(out.downloaded).toBe(false);
    expect(out.base64).toHaveLength(4 * Math.ceil(MAX_INLINE_BYTES / 3));
  });
});

describe("textOutput", () => {
  it("returns a page and saves the whole text when asked", async () => {
    const download = jest.fn();
    expect(textOutput("abcdef", { name: "a.lst", limit: 2, download: true }, { download })).toEqual({
      name: "a.lst",
      downloaded: true,
      text: "ab",
      offset: 0,
      total: 6,
      nextOffset: 2,
    });
    const [blob, name] = download.mock.calls[0] as [Blob, string];
    expect(name).toBe("a.lst");
    expect(await blob.text()).toBe("abcdef");
  });

  it("only returns the page when no download is asked for", () => {
    const download = jest.fn();
    expect(textOutput("abc", { name: "a.txt" }, { download })).toMatchObject({ downloaded: false, text: "abc", nextOffset: null });
    expect(download).not.toHaveBeenCalled();
  });
});

/*
 * Six bindings read a file argument and then built the File their page's own
 * loader takes, each with the same copy of the bytes.
 */
describe("asFile", () => {
  it("is a File of that name holding those bytes", async () => {
    const file = asFile({ name: "kernal.bin", bytes: new Uint8Array([1, 2, 3, 250]) });

    expect(file).toBeInstanceOf(File);
    expect(file.name).toBe("kernal.bin");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 250]));
    // No type unless one is given, as a file of an unknown kind has none.
    expect(file.type).toBe("");
  });

  it("carries the type it is given", () => {
    expect(asFile({ name: "project.zip", bytes: new Uint8Array(2) }, "application/zip").type).toBe("application/zip");
    expect(asFile({ name: "notes", bytes: new Uint8Array(0) }, "").type).toBe("");
  });

  it("holds its own copy: the bytes it was made from can change, or be part of something larger", async () => {
    const whole = new Uint8Array([9, 9, 1, 2, 3, 9]);
    const part = whole.subarray(2, 5);

    const file = asFile({ name: "part.bin", bytes: part });
    whole.fill(0);

    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });
});
