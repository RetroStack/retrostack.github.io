"use client";

import React from "react";
import TrainerDisplay from "./TrainerDisplay";

interface Mpf1DisplayProps {
  digits: number[] | null;
  onKeyDown?: (key: number) => void;
  onKeyUp?: (key: number) => void;
}

const KEYPAD_LABELS: string[][] = [
  ["C", "D", "E", "F", "MONI", "TAPE RD"],
  ["8", "9", "A", "B", "USER KEY", "TAPE WR"],
  ["4", "5", "6", "7", "STEP", "GO"],
  ["0", "1", "2", "3", "-", "+"],
];

const KEYPAD_VALUES: number[][] = [
  [0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11],
  [0x08, 0x09, 0x0a, 0x0b, 0x12, 0x13],
  [0x04, 0x05, 0x06, 0x07, 0x14, 0x15],
  [0x00, 0x01, 0x02, 0x03, 0x16, 0x17],
];

export default function Mpf1Display({ digits, onKeyDown, onKeyUp }: Mpf1DisplayProps) {
  return (
    <TrainerDisplay
      digits={digits}
      keypadLabels={KEYPAD_LABELS}
      keypadValues={KEYPAD_VALUES}
      segmentColor="#ff0000"
      darkColor="#330000"
      gridColumns={6}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    />
  );
}
