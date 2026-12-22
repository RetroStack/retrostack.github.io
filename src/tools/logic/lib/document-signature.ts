import type { Decoration } from "@/tools/logic/lib/types";

/** How many characters of a picture stand for it. */
const SAMPLES = 96;

/**
 * A short string that stands for a picture: its length, and characters taken
 * at even steps along it, with its last few.
 *
 * Not the picture hashed: that would read every character, at every change
 * to the sheet, which is the cost this is here to take away. A picture is
 * replaced whole, by another file, and two files of one length that agree
 * at every step do not happen by accident.
 */
export function pictureFingerprint(data: string): string {
  if (data.length <= SAMPLES) return data;
  const step = data.length / SAMPLES;
  let sampled = "";
  for (let i = 0; i < SAMPLES; i++) sampled += data[Math.floor(i * step)];
  return `${data.length}:${sampled}${data.slice(-16)}`;
}

/**
 * A decoration as it goes into the document's signature: itself, but for a
 * frame's picture, which goes in as its fingerprint.
 *
 * The signature is made again at every change to the sheet, a frame of a
 * drag included, and each decoration went into it whole: a frame holding a
 * photograph put megabytes into a string that was then compared with the
 * last one, every time anything moved.
 */
export function decorationForSignature(decoration: Decoration): unknown {
  return decoration.type === "image" ? { ...decoration, imageData: pictureFingerprint(decoration.imageData) } : decoration;
}
