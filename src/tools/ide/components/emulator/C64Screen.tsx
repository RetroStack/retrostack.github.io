"use client";

import React, { useRef, useEffect } from "react";

interface C64ScreenProps {
  displayBuffer: Uint8Array | null;
  borderColor: number;
  backgroundColor: number;
}

const COLS = 40;
const ROWS = 25;
const CHAR_W = 8;
const CHAR_H = 8;
const CANVAS_W = COLS * CHAR_W; // 320
const CANVAS_H = ROWS * CHAR_H; // 200
const BORDER = 24;

// C64 16-color palette
const C64_PALETTE = [
  "#000000", // 0 black
  "#ffffff", // 1 white
  "#880000", // 2 red
  "#aaffee", // 3 cyan
  "#cc44cc", // 4 purple
  "#00cc55", // 5 green
  "#0000aa", // 6 blue
  "#eeee77", // 7 yellow
  "#dd8855", // 8 orange
  "#664400", // 9 brown
  "#ff7777", // 10 light red
  "#333333", // 11 dark grey
  "#777777", // 12 grey
  "#aaff66", // 13 light green
  "#0088ff", // 14 light blue
  "#bbbbbb", // 15 light grey
];

export default function C64Screen({
  displayBuffer,
  borderColor,
  backgroundColor,
}: C64ScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const totalW = CANVAS_W + BORDER * 2;
    const totalH = CANVAS_H + BORDER * 2;

    // Draw border
    ctx.fillStyle = C64_PALETTE[borderColor & 0x0f] ?? C64_PALETTE[0];
    ctx.fillRect(0, 0, totalW, totalH);

    // Draw background
    ctx.fillStyle = C64_PALETTE[backgroundColor & 0x0f] ?? C64_PALETTE[0];
    ctx.fillRect(BORDER, BORDER, CANVAS_W, CANVAS_H);

    if (!displayBuffer) return;

    // Render characters
    ctx.font = `${CHAR_H}px monospace`;
    ctx.textBaseline = "top";
    ctx.fillStyle = C64_PALETTE[1]; // white text default

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const index = row * COLS + col;
        const byte =
          index < displayBuffer.length ? displayBuffer[index] : 0x20;

        if (byte === 0x20) continue;

        // Map PETSCII to ASCII (rough approximation: use uppercase)
        let ch: string;
        if (byte >= 0x41 && byte <= 0x5a) {
          ch = String.fromCharCode(byte); // A-Z
        } else if (byte >= 0x20 && byte <= 0x7e) {
          ch = String.fromCharCode(byte);
        } else {
          ch = "\u2588"; // block for unknown characters
        }

        const x = BORDER + col * CHAR_W;
        const y = BORDER + row * CHAR_H;
        ctx.fillText(ch, x, y);
      }
    }
  }, [displayBuffer, borderColor, backgroundColor]);

  return (
    <div
      style={{
        background: "#000",
        padding: 8,
        borderRadius: 8,
        display: "inline-block",
      }}
    >
      <canvas
        ref={canvasRef}
        data-emulator-display=""
        width={CANVAS_W + BORDER * 2}
        height={CANVAS_H + BORDER * 2}
        style={{ display: "block", imageRendering: "pixelated" }}
      />
    </div>
  );
}
