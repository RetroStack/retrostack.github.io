const MIL_TO_MM = 0.0254;

/** Landscape paper sizes in mils, as tabulated in KiCad's `page_info.cpp`. */
const PAPER_MILS: Record<string, [number, number]> = {
  A5: [8268, 5827],
  A4: [11693, 8268],
  A3: [16535, 11693],
  A2: [23386, 16535],
  A1: [33110, 23386],
  A0: [46811, 33110],
  A: [11000, 8500],
  B: [17000, 11000],
  C: [22000, 17000],
  D: [34000, 22000],
  E: [44000, 34000],
  GERBER: [32000, 32000],
  USLetter: [11000, 8500],
  USLegal: [14000, 8500],
  USLedger: [17000, 11000],
  User: [17000, 11000],
};

const toMm = (mils: number) => Math.round(mils * MIL_TO_MM * 1e4) / 1e4;

/** Returns the landscape size in millimetres (100 nm resolution), or undefined for unknown names. */
export function paperSizeMm(name: string): [number, number] | undefined {
  const mils = PAPER_MILS[name];
  return mils ? [toMm(mils[0]), toMm(mils[1])] : undefined;
}
