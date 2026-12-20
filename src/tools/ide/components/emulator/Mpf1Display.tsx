"use client";

import React from "react";
import TrainerDisplay from "./TrainerDisplay";
import { KEYPADS } from "@/tools/ide/lib/keypads";

interface Mpf1DisplayProps {
  digits: number[] | null;
  onKeyDown?: (code: number, label: string) => void;
  onKeyUp?: (code: number, label: string) => void;
}

export default function Mpf1Display({ digits, onKeyDown, onKeyUp }: Mpf1DisplayProps) {
  return (
    <TrainerDisplay
      digits={digits}
      keypadLabels={KEYPADS.mpf1.labels}
      keypadValues={KEYPADS.mpf1.codes}
      segmentColor="#ff0000"
      darkColor="#330000"
      gridColumns={6}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    />
  );
}
