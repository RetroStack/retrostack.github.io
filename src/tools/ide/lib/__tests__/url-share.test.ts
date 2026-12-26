/**
 * Share links carry the program in the URL hash.
 *
 * A link made now is `#share=2:` and the program's JSON, compressed, in
 * URL-safe base64. Every link made before is `#share=` and plain base64 of
 * the JSON's UTF-8 bytes (the same bytes the old
 * `unescape(encodeURIComponent)` trick produced), and still opens.
 */
import { deflateSync } from "fflate";
import { encodeShareUrl, decodeShareUrl, readShareHash, shareLinkFor, type ShareData } from "@/tools/ide/lib/url-share";
import { bytesToBase64Url } from "@/core/lib/encoding/base64";
import { MAX_COMPRESSED_SHARE_BYTES, MAX_RECOMMENDED_URL_LENGTH, MAX_URL_LENGTH } from "@/core/lib/storage/sharingUtils";

const data: ShareData = {
  source: "  LD A,0xFF ; ← ü 🙂\n  RET",
  machineId: "trs80-m1",
  cpu: "z80",
  syntax: "zilog",
};

/** A link in the form every one made before had. */
const legacyHash = (payload: object) => `#share=${Buffer.from(JSON.stringify(payload), "utf8").toString("base64")}`;
/** A link in the form made now, of anything at all. */
const hashOf = (text: string) => `#share=2:${bytesToBase64Url(deflateSync(new TextEncoder().encode(text)))}`;
const hashIn = (url: string) => url.slice(url.indexOf("#"));

/** A program of about `bytes` bytes that does not repeat itself: the worst a compressor meets in assembly. */
function program(bytes: number): string {
  const lines: string[] = [];
  let seed = 12345;
  for (let size = 0; size < bytes; ) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const line = `L${seed.toString(36)}: LD A,0x${(seed & 0xff).toString(16)} ; ${(seed >>> 3).toString(36)}`;
    lines.push(line);
    size += line.length + 1;
  }
  return lines.join("\n");
}

/*
 * A link was the program's JSON in plain base64: a third longer than the
 * program, with nothing to say when it had grown past what a chat or a mail
 * will carry. The other tools' links are compressed, versioned and measured.
 */
describe("a link made now", () => {
  it("is #share=2: and URL-safe base64, on the page's own address", () => {
    const url = encodeShareUrl(data);

    expect(url.startsWith(`${window.location.origin}${window.location.pathname}#share=2:`)).toBe(true);
    expect(hashIn(url)).toMatch(/^#share=2:[A-Za-z0-9_-]+$/);
  });

  it("is compressed: a program of a few kilobytes makes a link well under half the length it had", () => {
    const long: ShareData = { ...data, source: "        LD A,(HL)\n        INC HL\n        DJNZ LOOP\n".repeat(120) };

    const before = legacyHash(long).length;
    const now = hashIn(encodeShareUrl(long)).length;

    expect(before).toBeGreaterThan(6000);
    expect(now).toBeLessThan(before / 2);
    expect(decodeShareUrl(hashIn(encodeShareUrl(long)))).toEqual(long);
  });

  it("is read back, and one cut short on its way is damaged", () => {
    const hash = hashIn(encodeShareUrl(data));

    expect(readShareHash(hash)).toEqual({ kind: "share", data });
    expect(readShareHash(hash.slice(0, hash.length - 9))).toEqual({ kind: "damaged" });
    expect(readShareHash("#share=2:")).toEqual({ kind: "damaged" });
    expect(readShareHash("#share=2:%%%")).toEqual({ kind: "damaged" });
  });

  it("is damaged where what it holds is no program, or not JSON", () => {
    expect(readShareHash(hashOf("[1,2]"))).toEqual({ kind: "damaged" });
    expect(readShareHash(hashOf("not json at all"))).toEqual({ kind: "damaged" });
    expect(readShareHash(hashOf(JSON.stringify({ machineId: "c64" })))).toEqual({ kind: "damaged" });
  });

  it("is damaged where its version is one this page does not read", () => {
    const payload = hashIn(encodeShareUrl(data)).slice("#share=2:".length);

    expect(readShareHash(`#share=3:${payload}`)).toEqual({ kind: "damaged" });
  });

  it("is not unpacked past what a share may hold: a link made to fill memory is damaged, not opened", () => {
    // Four megabytes and a byte of spaces, which compress to a few kilobytes.
    const bomb = `#share=2:${bytesToBase64Url(deflateSync(new Uint8Array(4 * 1024 * 1024 + 1).fill(0x20)))}`;

    expect(bomb.length).toBeLessThan(MAX_URL_LENGTH);
    expect(readShareHash(bomb)).toEqual({ kind: "damaged" });
  });
});

describe("how long a link is", () => {
  it("is fine for a program of ordinary size", () => {
    const link = shareLinkFor(data);

    expect(link).toEqual({ url: encodeShareUrl(data), status: "ok", tooBig: false });
    expect(link.url.length).toBeLessThanOrEqual(MAX_RECOMMENDED_URL_LENGTH);
  });

  it("is long once it is past what every browser and service carries, and still a link", () => {
    const link = shareLinkFor({ ...data, source: program(5_000) });

    expect(link.url.length).toBeGreaterThan(MAX_RECOMMENDED_URL_LENGTH);
    expect(link.url.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
    expect(link).toMatchObject({ status: "warning", tooBig: false });
    expect(decodeShareUrl(hashIn(link.url))?.source).toBe(program(5_000));
  });

  it("is too big once it is past what a link can be: it would not arrive whole", () => {
    const link = shareLinkFor({ ...data, source: program(40_000) });

    expect(link.url.length).toBeGreaterThan(MAX_URL_LENGTH);
    expect(link).toMatchObject({ status: "error", tooBig: true });
  });

  it("is too big, whatever its length says, once it is more than a link is unpacked from", () => {
    // What is read back is refused past this many compressed bytes, so a link of them cannot be opened.
    const link = shareLinkFor({ ...data, source: program(80_000) });
    const compressed = deflateSync(new TextEncoder().encode(JSON.stringify({ ...data, source: program(80_000) })), { level: 9 });

    expect(compressed.length).toBeGreaterThan(MAX_COMPRESSED_SHARE_BYTES);
    expect(link.tooBig).toBe(true);
  });
});

describe("share URLs", () => {
  it("round-trips source outside Latin-1 through the hash", () => {
    const url = encodeShareUrl(data);
    expect(decodeShareUrl(url.slice(url.indexOf("#")))).toEqual(data);
  });

  it("decodes links made by the previous encoder (base64 of the UTF-8 bytes)", () => {
    const legacy = Buffer.from(JSON.stringify(data), "utf8").toString("base64");
    expect(decodeShareUrl(`#share=${legacy}`)).toEqual(data);
  });

  it("decodes a link made before whatever its length: those had no limit, and the ones out there still open", () => {
    const long: ShareData = { ...data, source: program(40_000) };

    expect(legacyHash(long).length).toBeGreaterThan(MAX_URL_LENGTH);
    expect(decodeShareUrl(legacyHash(long))).toEqual(long);
  });

  it("decodes a BASIC link made before", () => {
    const basic: ShareData = { ...data, source: "", mode: "basic", basicSource: '10 PRINT "HELLO ü"' };

    expect(readShareHash(legacyHash(basic))).toEqual({ kind: "share", data: basic });
  });

  describe("a BASIC program", () => {
    const basic: ShareData = { ...data, source: "", mode: "basic", basicSource: '10 PRINT "HELLO ü"\n20 END' };

    it("round-trips with its mode", () => {
      const url = encodeShareUrl(basic);
      expect(decodeShareUrl(url.slice(url.indexOf("#")))).toEqual(basic);
    });

    it("leaves a link without a mode an assembly link, as every link made so far is", () => {
      const url = encodeShareUrl(data);
      const decoded = decodeShareUrl(url.slice(url.indexOf("#")));
      expect(decoded?.mode).toBeUndefined();
      expect(decoded?.basicSource).toBeUndefined();
    });

    it("does not call a link BASIC unless it carries a BASIC program", () => {
      // A mode with no text to go with it would open the BASIC buffer on nothing.
      for (const hash of [legacyHash, (payload: object) => hashOf(JSON.stringify(payload))]) {
        expect(decodeShareUrl(hash({ ...data, mode: "basic" }))).toEqual(data);
        expect(decodeShareUrl(hash({ ...data, mode: "basic", basicSource: 42 }))).toEqual(data);
        expect(decodeShareUrl(hash({ ...data, mode: "forth", basicSource: "x" }))).toEqual(data);
      }
    });
  });

  it("returns null for hashes that are not share links or not decodable", () => {
    expect(decodeShareUrl("#other")).toBeNull();
    expect(decodeShareUrl("#share=%%%")).toBeNull();
    expect(decodeShareUrl(`#share=${btoa("[1,2]")}`)).toBeNull();
  });

  /*
   * No link and a link that will not decode were both "null", so a link cut
   * short in a chat message opened the page on the program that was there
   * before, with nothing to say a link had been tried.
   */
  describe("readShareHash", () => {
    it("says there is no share link where the hash is something else, or nothing", () => {
      expect(readShareHash("")).toEqual({ kind: "none" });
      expect(readShareHash("#other")).toEqual({ kind: "none" });
    });

    it("reads a link's program", () => {
      const url = encodeShareUrl(data);
      expect(readShareHash(url.slice(url.indexOf("#")))).toEqual({ kind: "share", data });
    });

    it("says a link is damaged when what follows #share= does not decode to a program", () => {
      const whole = encodeShareUrl(data);
      const hash = whole.slice(whole.indexOf("#"));
      // Cut short, as a link pasted through something that truncates is.
      expect(readShareHash(hash.slice(0, hash.length - 9))).toEqual({ kind: "damaged" });
      expect(readShareHash("#share=%%%")).toEqual({ kind: "damaged" });
      expect(readShareHash(`#share=${btoa("[1,2]")}`)).toEqual({ kind: "damaged" });
      expect(readShareHash("#share=")).toEqual({ kind: "damaged" });
    });
  });
});
