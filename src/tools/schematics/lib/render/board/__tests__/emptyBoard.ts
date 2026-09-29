import type { Board } from "@/tools/schematics/lib/kicad/board/BoardTypes";

/** A board with nothing on it, for painter tests that add a few items. */
export function emptyBoard(overrides: Partial<Board> = {}): Board {
  return {
    version: 20240108,
    thickness: 1.6,
    setup: { padToMaskClearance: 0, solderMaskMinWidth: 0, padToPasteClearance: 0, padToPasteClearanceRatio: 0 },
    paper: { name: "A4", width: 297, height: 210, portrait: false },
    titleBlock: { comments: {} },
    layers: [],
    nets: [{ name: "" }],
    footprints: [],
    tracks: [],
    vias: [],
    zones: [],
    graphics: [],
    texts: [],
    dimensions: [],
    skipped: {},
    ...overrides,
  };
}
