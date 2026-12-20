"use client";

import React from "react";
import TrainerDisplay from "./TrainerDisplay";
import { KEYPADS } from "@/tools/ide/lib/keypads";

interface Kim1DisplayProps {
  digits: number[] | null;
  onKeyDown?: (code: number, label: string) => void;
  onKeyUp?: (code: number, label: string) => void;
}

const kim1ButtonStyle = (_label: string, col: number) =>
  col >= 4 ? { background: "#553333" } : undefined;

export default function Kim1Display({ digits, onKeyDown, onKeyUp }: Kim1DisplayProps) {
  return (
    <TrainerDisplay
      digits={digits}
      keypadLabels={KEYPADS.kim1.labels}
      keypadValues={KEYPADS.kim1.codes}
      segmentColor="#ff0000"
      darkColor="#330000"
      gridColumns={6}
      buttonStyle={kim1ButtonStyle}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    />
  );
}
