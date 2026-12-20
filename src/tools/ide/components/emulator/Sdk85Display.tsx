"use client";

import React from "react";
import TrainerDisplay from "./TrainerDisplay";
import { KEYPADS } from "@/tools/ide/lib/keypads";

interface Sdk85DisplayProps {
  digits: number[] | null;
  onKeyDown?: (code: number, label: string) => void;
  onKeyUp?: (code: number, label: string) => void;
}

const sdk85ButtonStyle = (_label: string, col: number) =>
  col >= 4 ? { background: "#555" } : undefined;

export default function Sdk85Display({ digits, onKeyDown, onKeyUp }: Sdk85DisplayProps) {
  return (
    <TrainerDisplay
      digits={digits}
      keypadLabels={KEYPADS.sdk85.labels}
      keypadValues={KEYPADS.sdk85.codes}
      segmentColor="#00cc00"
      darkColor="#003300"
      gridColumns={6}
      buttonStyle={sdk85ButtonStyle}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    />
  );
}
