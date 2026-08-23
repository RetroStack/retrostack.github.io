"use client";

import React from "react";
import TrainerDisplay from "./TrainerDisplay";

interface Kim1DisplayProps {
  digits: number[] | null;
  onKeyDown?: (key: number) => void;
  onKeyUp?: (key: number) => void;
}

const KEYPAD_LABELS: string[][] = [
  ["C", "D", "E", "F", "AD", "DA"],
  ["8", "9", "A", "B", "+", "GO"],
  ["4", "5", "6", "7", "PC", "RS"],
  ["0", "1", "2", "3", "ST", " "],
];

const KEYPAD_VALUES: number[][] = [
  [0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11],
  [0x08, 0x09, 0x0a, 0x0b, 0x12, 0x13],
  [0x04, 0x05, 0x06, 0x07, 0x14, 0x15],
  [0x00, 0x01, 0x02, 0x03, 0x16, 0x17],
];

const kim1ButtonStyle = (_label: string, col: number) =>
  col >= 4 ? { background: "#553333" } : undefined;

export default function Kim1Display({ digits, onKeyDown, onKeyUp }: Kim1DisplayProps) {
  return (
    <TrainerDisplay
      digits={digits}
      keypadLabels={KEYPAD_LABELS}
      keypadValues={KEYPAD_VALUES}
      segmentColor="#ff0000"
      darkColor="#330000"
      gridColumns={6}
      buttonStyle={kim1ButtonStyle}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    />
  );
}
