/**
 * Share links that exist. A link is made once and opened for years, so the
 * bytes of one made today, the binary one made earlier opens as, and what is
 * said of one that is broken are pinned here as they are, letter for letter.
 */
import { ShareDecodeError, base64urlEncode, compressData } from "@/core/lib/storage/sharingUtils";
import { createShareUrl, decodeBinaryData, encodeBinaryData, shareLink } from "../sharing";

const LINKS = [
  { link: "1:y04tykvM0UvKzGNgYGBkYmZhZWPn4OTi5uHl4wcA", name: "kernal.bin", data: Uint8Array.from({ length: 16 }, (_, i) => i), description: "" },
  { link: "1:O7wn7_B6BkeFlNLcAgaG_wz_AQ", name: "ünï", data: new Uint8Array([0, 255, 0, 255]), description: "A dump" },
];

/** A link whose bytes are these, to open ones no encoder would make. */
const crafted = (bytes: number[]) => "1:" + base64urlEncode(compressData(new Uint8Array(bytes)));
const refusal = (link: string) => {
  try {
    decodeBinaryData(link);
  } catch (error) {
    return (error as Error).message;
  }
  return "(opened)";
};

describe("a binary's share link", () => {
  it.each(LINKS)("is made with the same bytes as before: $name", ({ link, name, data, description }) => {
    expect(encodeBinaryData(name, data, description)).toBe(link);
  });

  it.each(LINKS)("opens as the binary it was made from: $name", ({ link, name, data, description }) => {
    const opened = decodeBinaryData(link);

    expect(opened.name).toBe(name);
    expect([...opened.data]).toEqual([...data]);
    // No description is none at all, not an empty one.
    expect(opened.description).toBe(description || undefined);
  });

  it("sits after the shared page's address, in the fragment, with how long the address is", () => {
    expect(createShareUrl("1:abc")).toBe("http://localhost/tools/binary-rom-editor/shared#1:abc");
    expect(shareLink("kernal.bin", new Uint8Array([1, 2, 3]))).toEqual({
      url: "http://localhost/tools/binary-rom-editor/shared#1:y04tykvM0UvKzGNgYGRiBgA",
      error: null,
      status: "ok",
    });
  });

  it("says a link that does not decode is damaged, whatever in it is wrong", () => {
    // Two of these were the framing's own words ("Invalid share format: name not terminated") and one the browser's.
    for (const broken of ["nope", "1:!!!", crafted([65, 66]), crafted([65, 0, 66])]) {
      expect([broken, refusal(broken)]).toEqual([broken, "This link is damaged or incomplete. Ask the sender for a new link."]);
    }
  });

  it("keeps what it caught as the refusal's cause", () => {
    let thrown: unknown;
    try {
      decodeBinaryData(crafted([65, 66]));
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(ShareDecodeError);
    expect(thrown).toMatchObject({ kind: "damaged", cause: expect.objectContaining({ message: "Invalid share format: name not terminated" }) });
  });
});
