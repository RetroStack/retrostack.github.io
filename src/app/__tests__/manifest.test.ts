/**
 * The web app manifest's icons.
 *
 * A "maskable" icon is cropped by the device to its own shape, and only the
 * middle 80% is promised to survive. The manifest named one piece of art for
 * both purposes, whose lettering runs to the edges: installed, the logo's
 * text was cut off. The maskable icons are now their own, padded, files.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
import manifest from "../manifest.json";

const fileOf = (src: string) => path.join(process.cwd(), "public", src);

/** Width and height from a PNG's header. */
function pngSize(file: string): string {
  const header = readFileSync(file).subarray(0, 24);
  return `${header.readUInt32BE(16)}x${header.readUInt32BE(20)}`;
}

describe("the manifest's icons", () => {
  it("are files the site ships, of the sizes they are declared at", () => {
    for (const icon of manifest.icons) {
      expect([icon.src, existsSync(fileOf(icon.src))]).toEqual([icon.src, true]);
      expect([icon.src, pngSize(fileOf(icon.src))]).toEqual([icon.src, icon.sizes]);
    }
  });

  it("have padded art of their own where the device crops them", () => {
    const sources = (purpose: string) => manifest.icons.filter((icon) => icon.purpose === purpose).map((icon) => icon.src);

    expect(sources("maskable")).toHaveLength(2);
    expect(sources("any")).toHaveLength(2);
    // Not the one piece of art for both.
    for (const src of sources("maskable")) expect(sources("any")).not.toContain(src);
  });

  it("frame the maskable art with one colour, a tenth of the way in from every edge", () => {
    for (const icon of manifest.icons.filter((entry) => entry.purpose === "maskable")) {
      const { width, height, at } = decodePng(fileOf(icon.src));
      const rim = Math.floor(width * 0.09);
      const corner = at(0, 0);
      const strays: string[] = [];
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const inRim = x < rim || y < rim || x >= width - rim || y >= height - rim;
          if (inRim && at(x, y) !== corner) strays.push(`${x},${y}`);
        }
      }
      expect([icon.src, strays.slice(0, 3)]).toEqual([icon.src, []]);
      // And it is a frame around something: the middle is not that colour.
      expect(at(width >> 1, height >> 1)).not.toBe(corner);
    }
  });

  it("keep the art that runs to the edges for where nothing is cropped", () => {
    for (const icon of manifest.icons.filter((entry) => entry.purpose === "any")) {
      const { width, height, at } = decodePng(fileOf(icon.src));
      // The lettering reaches into the outer tenth, which is why this art cannot be the maskable one.
      const corner = at(0, 0);
      let reaches = false;
      const rim = Math.floor(width * 0.09);
      for (let y = 0; y < height && !reaches; y++) for (let x = 0; x < width; x++) if ((x < rim || y < rim || x >= width - rim || y >= height - rim) && at(x, y) !== corner) reaches = true;
      expect([icon.src, reaches]).toEqual([icon.src, true]);
    }
  });
});

/** A PNG's pixels, as "r,g,b" strings: enough of the format for the two kinds of file here (8-bit RGB and RGBA, not interlaced). */
function decodePng(file: string): { width: number; height: number; at(x: number, y: number): string } {
  const data = readFileSync(file);
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  const channels = { 2: 3, 6: 4 }[data[25]];
  if (data[24] !== 8 || !channels || data[28] !== 0) throw new Error(`${file}: not an 8-bit RGB or RGBA PNG without interlacing`);

  const chunks: Buffer[] = [];
  for (let offset = 8; offset < data.length; ) {
    const length = data.readUInt32BE(offset);
    if (data.toString("latin1", offset + 4, offset + 8) === "IDAT") chunks.push(data.subarray(offset + 8, offset + 8 + length));
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      const estimate = left + up - upLeft;
      const paeth = Math.abs(estimate - left) <= Math.abs(estimate - up) && Math.abs(estimate - left) <= Math.abs(estimate - upLeft) ? left : Math.abs(estimate - up) <= Math.abs(estimate - upLeft) ? up : upLeft;
      const predicted = [0, left, up, (left + up) >> 1, paeth][filter];
      pixels[y * stride + x] = (value + predicted) & 0xff;
    }
  }
  return { width, height, at: (x, y) => Array.from(pixels.subarray(y * stride + x * channels, y * stride + x * channels + 3)).join(",") };
}
