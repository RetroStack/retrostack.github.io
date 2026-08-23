/**
 * Character-cell screens draw into one ImageData per canvas and reuse it every frame.
 * Reading the canvas back with getImageData after clearing it was pure cost: ~393 KB of
 * garbage per TRS-80 frame at 60 fps.
 */
import { acquireFrame, clearFrame } from "@/tools/ide/components/emulator/character-frame";

function fakeContext() {
  return {
    createImageData: jest.fn((width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    })) as unknown as CanvasRenderingContext2D["createImageData"],
  };
}

describe("acquireFrame", () => {
  it("reuses the frame while the size is unchanged and allocates only when it changes", () => {
    const ctx = fakeContext();
    const first = acquireFrame(ctx, null, 512, 192);
    const again = acquireFrame(ctx, first, 512, 192);
    expect(again).toBe(first);
    const resized = acquireFrame(ctx, first, 280, 240);
    expect(resized).not.toBe(first);
    expect(ctx.createImageData).toHaveBeenCalledTimes(2);
  });
});

describe("clearFrame", () => {
  it("clears to opaque black", () => {
    const pixels = new Uint8ClampedArray(4 * 4 * 4).fill(0x7f);
    clearFrame(pixels);
    for (let i = 0; i < pixels.length; i += 4) {
      expect([pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]]).toEqual([0, 0, 0, 255]);
    }
  });
});
