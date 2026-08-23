"use client";

import React, { useMemo } from "react";

interface TerminalViewProps {
  displayBuffer: Uint8Array | null;
  cols: number;
  rows: number;
  cursorX: number;
  cursorY: number;
  textColor: string;
  bgColor: string;
  glowColor?: string;
}

export default function TerminalView({
  displayBuffer,
  cols,
  rows,
  cursorX,
  cursorY,
  textColor,
  bgColor,
  glowColor,
}: TerminalViewProps) {
  const lines = useMemo(() => {
    const result: string[] = [];
    for (let row = 0; row < rows; row++) {
      let line = "";
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        const byte =
          displayBuffer && index < displayBuffer.length
            ? displayBuffer[index]
            : 0x20;
        line += byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : " ";
      }
      result.push(line);
    }
    return result;
  }, [displayBuffer, cols, rows]);

  return (
    <div
      style={{
        background: bgColor,
        padding: 16,
        borderRadius: 8,
        display: "inline-block",
      }}
    >
      <pre
        style={{
          fontFamily: "'Courier New', Courier, monospace",
          fontSize: 14,
          lineHeight: "16px",
          color: textColor,
          margin: 0,
          position: "relative",
          textShadow: glowColor
            ? `0 0 4px ${glowColor}, 0 0 8px ${glowColor}`
            : undefined,
        }}
      >
        {lines.map((line, row) => (
          <div key={row} style={{ height: 16, whiteSpace: "pre" }}>
            {row === cursorY ? (
              <>
                {line.substring(0, cursorX)}
                <span
                  style={{
                    background: textColor,
                    color: bgColor,
                  }}
                >
                  {line[cursorX] ?? " "}
                </span>
                {line.substring(cursorX + 1)}
              </>
            ) : (
              line
            )}
          </div>
        ))}
      </pre>
    </div>
  );
}
