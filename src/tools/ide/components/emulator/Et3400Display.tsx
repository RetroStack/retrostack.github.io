"use client";

import React from "react";
import TrainerDisplay from "./TrainerDisplay";
import { KEYPADS } from "@/tools/ide/lib/keypads";

interface Et3400DisplayProps {
  digits: number[] | null;
  onKeyDown?: (code: number, label: string) => void;
  onKeyUp?: (code: number, label: string) => void;
}

const et3400ButtonStyle = (label: string, _col: number) =>
  label === "RESET" ? { background: "#555" } : undefined;

export default function Et3400Display({ digits, onKeyDown, onKeyUp }: Et3400DisplayProps) {
  return (
    <TrainerDisplay
      digits={digits}
      keypadLabels={KEYPADS.et3400.labels}
      keypadValues={KEYPADS.et3400.codes}
      segmentColor="#ffaa00"
      darkColor="#332200"
      gridColumns={5}
      buttonStyle={et3400ButtonStyle}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    />
  );
}
