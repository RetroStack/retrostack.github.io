import { URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";
import { encodeBinaryData, decodeBinaryData, createShareUrl, getUrlLengthStatus, shareLink } from "../sharing";

/** Deterministic noise: incompressible, so the URL length tracks the data size. */
function noiseBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  let state = 12345;
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    out[i] = state >>> 24;
  }
  return out;
}

describe("shareability is measured on the encoded URL", () => {
  const erasedEprom = new Uint8Array(64 * 1024).fill(0xff);

  it("keeps a 64 KB erased EPROM image within the recommended URL length", () => {
    const url = createShareUrl(encodeBinaryData("27C512", erasedEprom));
    expect(getUrlLengthStatus(url)).toBe("ok");
  });

  it("round-trips the 64 KB image byte for byte", () => {
    const decoded = decodeBinaryData(encodeBinaryData("27C512", erasedEprom, "blank"));
    expect(decoded.name).toBe("27C512");
    expect(decoded.description).toBe("blank");
    expect(decoded.data).toEqual(erasedEprom);
  });

  it("reports incompressible data from its actual length", () => {
    const url = createShareUrl(encodeBinaryData("noise", noiseBytes(8 * 1024)));
    expect(getUrlLengthStatus(url)).toBe("error");
  });
});

describe("shareLink", () => {
  it("makes a link Share offers, graded by its length", () => {
    const link = shareLink("27C512", new Uint8Array(1024).fill(0xff), "blank");
    expect(link).toMatchObject({ error: null, status: "ok" });
    expect(decodeBinaryData(link.url!.split("#")[1]!)).toMatchObject({ name: "27C512", description: "blank" });
  });

  it("refuses a link longer than any browser keeps, saying to export instead", () => {
    expect(shareLink("noise", noiseBytes(8 * 1024))).toEqual({ url: null, error: URL_LENGTH_MESSAGES.error, status: "error" });
  });
});
