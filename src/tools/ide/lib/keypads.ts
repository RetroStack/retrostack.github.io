/**
 * The trainers' keypads: what each key is labelled and the code it sends its
 * machine. One table for the on-screen buttons and for the agent's
 * `ide_type_keys`, so a key is the same key pressed either way. What a code
 * is wired to - a crossing in the matrix, or a line of the CPU's - is in the
 * machine's config.
 */

export interface KeypadLayout {
  /** The labels, in the rows the keypad is drawn in. " " is a gap. */
  labels: string[][];
  /** The code each key sends, in the same places. */
  codes: number[][];
}

const GAP = 0xff;

export const KEYPADS: Record<string, KeypadLayout> = {
  kim1: {
    labels: [
      ["C", "D", "E", "F", "AD", "DA"],
      ["8", "9", "A", "B", "+", "GO"],
      ["4", "5", "6", "7", "PC", "RS"],
      ["0", "1", "2", "3", "ST", " "],
    ],
    codes: [
      [0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11],
      [0x08, 0x09, 0x0a, 0x0b, 0x12, 0x13],
      [0x04, 0x05, 0x06, 0x07, 0x14, 0x15],
      [0x00, 0x01, 0x02, 0x03, 0x16, GAP],
    ],
  },
  // The board has 36 keys. INTR is not drawn: it is on the Z80's interrupt line, and no CPU core takes a key there.
  mpf1: {
    labels: [
      ["C", "D", "E", "F", "MONI", "TAPE RD"],
      ["8", "9", "A", "B", "USER KEY", "TAPE WR"],
      ["4", "5", "6", "7", "STEP", "GO"],
      ["0", "1", "2", "3", "-", "+"],
      ["ADDR", "DATA", "PC", "REG", "CBR", "SBR"],
      ["INS", "DEL", "MOVE", "RELA", "RS", " "],
    ],
    codes: [
      [0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11],
      [0x08, 0x09, 0x0a, 0x0b, 0x12, 0x13],
      [0x04, 0x05, 0x06, 0x07, 0x14, 0x15],
      [0x00, 0x01, 0x02, 0x03, 0x16, 0x17],
      [0x18, 0x19, 0x1a, 0x1b, 0x1c, 0x1d],
      [0x1e, 0x1f, 0x20, 0x21, 0x22, GAP],
    ],
  },
  // Sixteen keys and RESET. A key's second meaning (D is DO, A is AUTO) is the monitor's, after RESET.
  // Every row is as long as the first: a short one let the next row's keys flow up into it.
  et3400: {
    labels: [
      ["C", "D", "E", "F", "RESET"],
      ["8", "9", "A", "B", " "],
      ["4", "5", "6", "7", " "],
      ["0", "1", "2", "3", " "],
    ],
    codes: [
      [0x0c, 0x0d, 0x0e, 0x0f, 0x10],
      [0x08, 0x09, 0x0a, 0x0b, GAP],
      [0x04, 0x05, 0x06, 0x07, GAP],
      [0x00, 0x01, 0x02, 0x03, GAP],
    ],
  },
  // A key's code is what the 8279 hands the monitor for it: the scan line times eight plus the return line.
  // EXEC is also the point and NEXT the comma, on the board as here. VECT INTR is not drawn: it is on the
  // 8085's RST 7.5 line, and no CPU core takes a key there.
  sdk85: {
    labels: [
      ["C", "D", "E", "F", "GO", "SINGLE"],
      ["8", "9", "A", "B", "EXAM", "SUBST"],
      ["4", "5", "6", "7", "NEXT", "EXEC"],
      ["0", "1", "2", "3", "RESET", " "],
    ],
    codes: [
      [0x0c, 0x0d, 0x0e, 0x0f, 0x12, 0x15],
      [0x08, 0x09, 0x0a, 0x0b, 0x14, 0x13],
      [0x04, 0x05, 0x06, 0x07, 0x11, 0x10],
      [0x00, 0x01, 0x02, 0x03, 0x16, GAP],
    ],
  },
};

/** The labels on a machine's keypad, in the order they are drawn. None for a machine without one. */
export function keypadLabels(machineId: string): string[] {
  return (KEYPADS[machineId]?.labels ?? []).flat().filter((label) => label !== " ");
}

/** The code of the key with this label on a machine's keypad, in any case. */
export function keypadCode(machineId: string, label: string): number | undefined {
  const layout = KEYPADS[machineId];
  const wanted = label.trim().toUpperCase();
  if (!layout || !wanted) return undefined;
  for (const [row, labels] of layout.labels.entries()) {
    const column = labels.findIndex((candidate) => candidate.toUpperCase() === wanted);
    if (column >= 0) return layout.codes[row]![column];
  }
  return undefined;
}
