"use client";

import React from "react";
import TrainerDisplay from "./TrainerDisplay";

interface Et3400DisplayProps {
  digits: number[] | null;
  onKeyDown?: (key: number) => void;
  onKeyUp?: (key: number) => void;
}

// 17 keys: 0-F plus a function key (FN)
const KEYPAD_LABELS: string[][] = [
  ["C", "D", "E", "F", "FN"],
  ["8", "9", "A", "B"],
  ["4", "5", "6", "7"],
  ["0", "1", "2", "3"],
];

const KEYPAD_VALUES: number[][] = [
  [0x0c, 0x0d, 0x0e, 0x0f, 0x10],
  [0x08, 0x09, 0x0a, 0x0b],
  [0x04, 0x05, 0x06, 0x07],
  [0x00, 0x01, 0x02, 0x03],
];

const et3400ButtonStyle = (label: string, _col: number) =>
  label === "FN" ? { background: "#555" } : undefined;

export default function Et3400Display({ digits, onKeyDown, onKeyUp }: Et3400DisplayProps) {
  return (
    <TrainerDisplay
      digits={digits}
      keypadLabels={KEYPAD_LABELS}
      keypadValues={KEYPAD_VALUES}
      segmentColor="#ffaa00"
      darkColor="#332200"
      gridColumns={5}
      buttonStyle={et3400ButtonStyle}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    />
  );
}
