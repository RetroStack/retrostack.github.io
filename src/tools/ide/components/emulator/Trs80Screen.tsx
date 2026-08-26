"use client";

import React, { useRef, useEffect } from "react";
import { TRS80_CHAR_ROM } from "@/tools/ide/lib/core/emulator/components/trs80/charrom";
import type { PhosphorType } from "@/tools/ide/store/display-store";
import { PHOSPHOR_COLORS } from "./phosphor-colors";
import { acquireFrame, clearFrame } from "./character-frame";

interface Trs80ScreenProps {
  displayBuffer: Uint8Array | null;
  /** When true, bit 6 passes through to character ROM (lowercase mod installed).
   *  When false (standard), ROM bit 6 = NOR(char bit 5, char bit 7). */
  lowercaseMod?: boolean;
  /** Optional override character ROM data (128 chars × 8 bytes each = 1024 bytes) */
  characterRom?: Uint8Array | null;
  /** Display scale factor (1 = native, 2 = doubled) */
  scale?: number;
  /** Phosphor color type */
  phosphorType?: PhosphorType;
  /** When true, render 32-column double-width characters */
  wideMode?: boolean;
}

const COLS = 64;
const ROWS = 16;
const CHAR_W = 8;
const CHAR_H = 12;
const CANVAS_W = COLS * CHAR_W; // 512
const CANVAS_H = ROWS * CHAR_H; // 192

// TRS-80 character ROM is 5 pixels wide (bits 4..0 of each byte)
const CHAR_ROM_WIDTH = 5;
const CHAR_ROM_HEIGHT = 8;

/** Set a pixel in ImageData with given RGB */
function setPixel(
  imgData: Uint8ClampedArray,
  canvasWidth: number,
  px: number,
  py: number,
  r: number,
  g: number,
  b: number,
) {
  const offset = (py * canvasWidth + px) * 4;
  imgData[offset] = r;
  imgData[offset + 1] = g;
  imgData[offset + 2] = b;
  imgData[offset + 3] = 255;
}

/**
 * Render a TRS-80 block graphics character (0x80-0xBF) into ImageData.
 * The low 6 bits map to a 2x3 grid of blocks.
 */
function drawBlockGraphic(
  imgData: Uint8ClampedArray,
  canvasWidth: number,
  code: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
) {
  const bits = code & 0x3f;
  const bw = CHAR_W / 2;
  const bh = CHAR_H / 3;
  for (let i = 0; i < 6; i++) {
    if (bits & (1 << i)) {
      const bx = (i % 2) * bw;
      const by = Math.floor(i / 2) * bh;
      for (let py = 0; py < bh; py++) {
        for (let px = 0; px < bw; px++) {
          setPixel(imgData, canvasWidth, x + bx + px, y + by + py, r, g, b);
        }
      }
    }
  }
}

/**
 * Render an ASCII character using the character ROM.
 */
function drawCharRom(
  imgData: Uint8ClampedArray,
  canvasWidth: number,
  charCode: number,
  cellX: number,
  cellY: number,
  r: number,
  g: number,
  b: number,
  charRomData?: Uint8Array | null,
) {
  const charIndex = charCode & 0x7f;
  const romOffset = charIndex * CHAR_ROM_HEIGHT;
  const rom = charRomData ?? TRS80_CHAR_ROM;

  for (let row = 0; row < CHAR_ROM_HEIGHT; row++) {
    const romByte = rom[romOffset + row];
    for (let bit = 0; bit < CHAR_ROM_WIDTH; bit++) {
      if (romByte & (1 << (CHAR_ROM_WIDTH - 1 - bit))) {
        setPixel(imgData, canvasWidth, cellX + bit + 1, cellY + row, r, g, b);
      }
    }
  }
}

/** Render a block graphic at 2× width (wide mode) */
function drawBlockGraphicWide(
  imgData: Uint8ClampedArray,
  canvasWidth: number,
  code: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
) {
  const bits = code & 0x3f;
  const bw = CHAR_W; // doubled from CHAR_W/2
  const bh = CHAR_H / 3;
  for (let i = 0; i < 6; i++) {
    if (bits & (1 << i)) {
      const bx = (i % 2) * bw;
      const by = Math.floor(i / 2) * bh;
      for (let py = 0; py < bh; py++) {
        for (let px = 0; px < bw; px++) {
          setPixel(imgData, canvasWidth, x + bx + px, y + by + py, r, g, b);
        }
      }
    }
  }
}

/** Render a character ROM glyph at 2× width (wide mode) */
function drawCharRomWide(
  imgData: Uint8ClampedArray,
  canvasWidth: number,
  charCode: number,
  cellX: number,
  cellY: number,
  r: number,
  g: number,
  b: number,
  charRomData?: Uint8Array | null,
) {
  const charIndex = charCode & 0x7f;
  const romOffset = charIndex * CHAR_ROM_HEIGHT;
  const rom = charRomData ?? TRS80_CHAR_ROM;

  for (let row = 0; row < CHAR_ROM_HEIGHT; row++) {
    const romByte = rom[romOffset + row];
    for (let bit = 0; bit < CHAR_ROM_WIDTH; bit++) {
      if (romByte & (1 << (CHAR_ROM_WIDTH - 1 - bit))) {
        // Double each pixel column
        setPixel(imgData, canvasWidth, cellX + bit * 2 + 2, cellY + row, r, g, b);
        setPixel(imgData, canvasWidth, cellX + bit * 2 + 3, cellY + row, r, g, b);
      }
    }
  }
}

/**
 * Map a character code byte to a character ROM index.
 */
function charRomIndex(code: number, lowercaseMod: boolean): number {
  if (lowercaseMod) {
    return code & 0x7f;
  }
  const bit5 = (code >> 5) & 1;
  const bit7 = (code >> 7) & 1;
  const romBit6 = (bit5 | bit7) === 0 ? 1 : 0;
  return (code & 0x3f) | (romBit6 << 6);
}

export default function Trs80Screen({ displayBuffer, lowercaseMod = false, characterRom, scale = 2, phosphorType = "green", wideMode = false }: Trs80ScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<ImageData | null>(null);

  // In wide mode: 32 cols × 16px = 512px (same canvas width)
  const effectiveCols = wideMode ? 32 : COLS;
  const effectiveCharW = wideMode ? CHAR_W * 2 : CHAR_W;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Render via ImageData for pixel-perfect character ROM rendering, into one frame that
    // is reused every render rather than read back from the canvas.
    const frame = acquireFrame(ctx, frameRef.current, CANVAS_W, CANVAS_H);
    frameRef.current = frame;
    const pixels = frame.data;
    clearFrame(pixels);

    if (!displayBuffer) {
      ctx.putImageData(frame, 0, 0);
      return;
    }

    const { r, g, b } = PHOSPHOR_COLORS[phosphorType];

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < effectiveCols; col++) {
        // In wide mode, hardware forces address bit 0 low → only even columns are read
        const index = row * COLS + (wideMode ? col * 2 : col);
        const byte =
          index < displayBuffer.length ? displayBuffer[index] : 0x20;
        const x = col * effectiveCharW;
        const y = row * CHAR_H;

        if (wideMode) {
          if (byte & 0x80) {
            drawBlockGraphicWide(pixels, CANVAS_W, byte, x, y, r, g, b);
          } else {
            drawCharRomWide(pixels, CANVAS_W, charRomIndex(byte, lowercaseMod), x, y, r, g, b, characterRom);
          }
        } else {
          if (byte & 0x80) {
            drawBlockGraphic(pixels, CANVAS_W, byte, x, y, r, g, b);
          } else {
            drawCharRom(pixels, CANVAS_W, charRomIndex(byte, lowercaseMod), x, y, r, g, b, characterRom);
          }
        }
      }
    }

    ctx.putImageData(frame, 0, 0);
  }, [displayBuffer, lowercaseMod, characterRom, phosphorType, wideMode, effectiveCols, effectiveCharW]);

  return (
    <div
      style={{
        background: "#000",
        padding: 16,
        borderRadius: 8,
        display: "inline-block",
      }}
    >
      <canvas
        ref={canvasRef}
        data-emulator-display=""
        width={CANVAS_W}
        height={CANVAS_H}
        style={{
          display: "block",
          imageRendering: "pixelated",
          width: CANVAS_W * scale,
          /*
            Shrink to fit rather than being cut off.

            At the default 2x scale the canvas is 1024 CSS px, and the emulator
            panel is narrower than that at any ordinary window size — at 1600x1000
            the container ended 483px short, so the screen showed only up to "AB"
            of its character set. It looked like the emulator was rendering half a
            screen. The max sizes bring it inside the panel and the aspect ratio
            below keeps its shape, so the whole display is visible at any size
            and still exact when there is room for it.
          */
          maxWidth: "100%",
          maxHeight: "100%",
          // `aspectRatio` with an automatic height, not `object-fit`: object-fit
          // letterboxes the picture inside a box that keeps its own height, so
          // the element stayed 384px tall with bars above and below. Driving the
          // box's ratio shrinks it in both directions together.
          aspectRatio: `${CANVAS_W * scale} / ${CANVAS_H * scale}`,
          height: "auto",
        }}
      />
    </div>
  );
}
