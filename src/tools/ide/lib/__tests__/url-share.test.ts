/**
 * Share links carry the program as base64 in the URL hash. `btoa` only accepts
 * Latin-1, so the JSON is encoded to UTF-8 bytes first; the bytes - and so every
 * link already out there - are the same ones the old `unescape(encodeURIComponent)`
 * trick produced.
 */
import { encodeShareUrl, decodeShareUrl, readShareHash, type ShareData } from "@/tools/ide/lib/url-share";

const data: ShareData = {
  source: "  LD A,0xFF ; ← ü 🙂\n  RET",
  machineId: "trs80-m1",
  cpu: "z80",
  syntax: "zilog",
};

describe("share URLs", () => {
  it("round-trips source outside Latin-1 through the hash", () => {
    const url = encodeShareUrl(data);
    expect(decodeShareUrl(url.slice(url.indexOf("#")))).toEqual(data);
  });

  it("decodes links made by the previous encoder (base64 of the UTF-8 bytes)", () => {
    const legacy = Buffer.from(JSON.stringify(data), "utf8").toString("base64");
    expect(decodeShareUrl(`#share=${legacy}`)).toEqual(data);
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
      const hash = (payload: object) => `#share=${Buffer.from(JSON.stringify(payload), "utf8").toString("base64")}`;
      expect(decodeShareUrl(hash({ ...data, mode: "basic" }))).toEqual(data);
      expect(decodeShareUrl(hash({ ...data, mode: "basic", basicSource: 42 }))).toEqual(data);
      expect(decodeShareUrl(hash({ ...data, mode: "forth", basicSource: "x" }))).toEqual(data);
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
