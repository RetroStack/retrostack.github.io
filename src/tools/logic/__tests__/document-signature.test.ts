/**
 * What a decoration puts into the document's signature.
 *
 * The signature is a string that changes whenever the drawing does; unsaved
 * work and the undo steps are both read off it, and it is made again at
 * every change to the sheet, a frame of a drag included. Each decoration
 * went into it whole, so a frame holding a photograph put the photograph
 * into it, megabytes of it, every time anything on the sheet moved.
 */
import { decorationForSignature, pictureFingerprint } from "@/tools/logic/lib/document-signature";
import type { ImageDecoration, RectangleDecoration } from "@/tools/logic/lib/types";

const STYLE = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };
const frame = (imageData: string): ImageDecoration => ({ id: "R0" as ImageDecoration["id"], type: "image", style: STYLE, position: { x: 10, y: 10 }, width: 100, height: 80, imageData, preserveAspectRatio: true });
/** A data URL of `length` characters after its header, every one drawn from `seed`. */
const picture = (length: number, seed: number) => {
  let state = seed;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let body = "";
  for (let i = 0; i < length; i++) {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    body += alphabet[state % 64];
  }
  return `data:image/png;base64,${body}`;
};

describe("a frame's picture in the document's signature", () => {
  it("is a few characters, whatever the picture's size", () => {
    const large = frame(picture(3_000_000, 1));

    expect(JSON.stringify(decorationForSignature(large)).length).toBeLessThan(600);
  });

  it("is the same for the same picture, and another for another picture", () => {
    const one = picture(200_000, 1);

    expect(pictureFingerprint(one)).toBe(pictureFingerprint(`${one}`));
    expect(pictureFingerprint(picture(200_000, 2))).not.toBe(pictureFingerprint(one));
    expect(pictureFingerprint(picture(200_001, 1))).not.toBe(pictureFingerprint(one));
  });

  it("is the picture itself where that is no longer than a fingerprint", () => {
    expect(pictureFingerprint("")).toBe("");
    expect(pictureFingerprint("data:image/png;base64,iVBORw==")).toBe("data:image/png;base64,iVBORw==");
  });

  it("leaves the rest of the frame in: where it is, how large, how it is drawn", () => {
    const entry = decorationForSignature(frame(picture(50_000, 1)));

    expect(entry).toMatchObject({ id: "R0", type: "image", position: { x: 10, y: 10 }, width: 100, height: 80, style: STYLE });
  });
});

describe("every other decoration in the document's signature", () => {
  it("is itself", () => {
    const box: RectangleDecoration = { id: "R1" as RectangleDecoration["id"], type: "rectangle", style: STYLE, position: { x: 0, y: 0 }, width: 40, height: 20 };

    expect(decorationForSignature(box)).toBe(box);
  });
});
