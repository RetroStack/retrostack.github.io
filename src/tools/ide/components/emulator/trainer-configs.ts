/**
 * The seven-segment trainers: each one's keypad and the paint of its display
 * and keys. One display component draws them all; this is what differs. The
 * colours are the hardware's and stay literal.
 *
 * @module tools/ide/components/emulator/trainer-configs
 */

import type { CSSProperties } from "react";
import { KEYPADS } from "@/tools/ide/lib/keypads";

export interface TrainerConfig {
  keypadLabels: string[][];
  keypadValues: number[][];
  /** A lit segment */
  segmentColor: string;
  /** A dark segment */
  darkColor: string;
  /** Keys across the keypad */
  gridColumns: number;
  /** The keys painted differently: a column of command keys, or one key */
  buttonStyle?: (label: string, col: number) => CSSProperties | undefined;
}

const keypadOf = (id: keyof typeof KEYPADS) => ({ keypadLabels: KEYPADS[id].labels, keypadValues: KEYPADS[id].codes });

export const TRAINER_CONFIGS = {
  mpf1: { ...keypadOf("mpf1"), segmentColor: "#ff0000", darkColor: "#330000", gridColumns: 6 },
  sdk85: {
    ...keypadOf("sdk85"),
    segmentColor: "#00cc00",
    darkColor: "#003300",
    gridColumns: 6,
    buttonStyle: (_label, col) => (col >= 4 ? { background: "#555" } : undefined),
  },
  kim1: {
    ...keypadOf("kim1"),
    segmentColor: "#ff0000",
    darkColor: "#330000",
    gridColumns: 6,
    buttonStyle: (_label, col) => (col >= 4 ? { background: "#553333" } : undefined),
  },
  et3400: {
    ...keypadOf("et3400"),
    segmentColor: "#ffaa00",
    darkColor: "#332200",
    gridColumns: 5,
    buttonStyle: (label) => (label === "RESET" ? { background: "#555" } : undefined),
  },
} satisfies Record<string, TrainerConfig>;
