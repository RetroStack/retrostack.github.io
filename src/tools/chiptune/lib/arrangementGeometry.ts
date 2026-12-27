/**
 * Where things sit on the arrangement.
 *
 * Pure arithmetic, kept out of the components so the layout can be tested
 * without rendering anything — and so the same numbers drive the grid, the
 * ruler, the mini-map and hit-testing rather than each re-deriving them.
 *
 * The unit throughout is the row. Pixels only appear at the edges.
 */

export interface ArrangementScale {
  /** Horizontal pixels per row. */
  pixelsPerRow: number;
  /** Height of one track lane, in pixels. */
  laneHeight: number;
  /** Rows per bar, for the ruler's bar lines. */
  rowsPerBar: number;
}

/** Zoom stops, in pixels per row. A bar is 16 rows at the default subdivision. */
export const ZOOM_LEVELS = [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24] as const;

export const DEFAULT_ZOOM_INDEX = 3;

/**
 * A zoom stop as the status bar writes it: how many times the size the editor
 * opens at. The stop itself is pixels to a row, which says nothing to anyone.
 */
export function zoomLabel(index: number): string {
  return `×${Number((ZOOM_LEVELS[index] / ZOOM_LEVELS[DEFAULT_ZOOM_INDEX]).toFixed(2))}`;
}

/**
 * Move one zoom stop in the direction a request implies.
 *
 * The shared `ZoomControls` is a stepper over a continuous number, while this
 * tool zooms through named stops — the stops are not evenly spaced, so a raw
 * `zoom ± step` would land between two of them. Only the direction is taken.
 */
export function stepZoomIndex(index: number, requestedZoom: number): number {
  const current = ZOOM_LEVELS[index];
  if (requestedZoom > current) return Math.min(ZOOM_LEVELS.length - 1, index + 1);
  if (requestedZoom < current) return Math.max(0, index - 1);
  return index;
}

/** The zoom stop that fits `rows` into `availableWidth`, for zoom-to-fit. */
export function fitZoomIndex(rows: number, availableWidth: number): number {
  if (rows <= 0 || availableWidth <= 0) return DEFAULT_ZOOM_INDEX;
  const wanted = availableWidth / rows;

  let best = 0;
  for (let index = 0; index < ZOOM_LEVELS.length; index++) {
    if (ZOOM_LEVELS[index] <= wanted) best = index;
  }
  return best;
}

export const DEFAULT_LANE_HEIGHT = 56;

/** Narrow enough to keep a long song on screen, wide enough to still hit. */
export const MIN_CLIP_WIDTH_PX = 6;

export function rowToX(row: number, scale: ArrangementScale): number {
  return row * scale.pixelsPerRow;
}

export function xToRow(x: number, scale: ArrangementScale): number {
  return scale.pixelsPerRow > 0 ? x / scale.pixelsPerRow : 0;
}

export function laneTop(trackIndex: number, scale: ArrangementScale): number {
  return trackIndex * scale.laneHeight;
}

/** Which lane a y coordinate falls in, or null above or below the tracks. */
export function yToTrackIndex(y: number, trackCount: number, scale: ArrangementScale): number | null {
  if (y < 0 || scale.laneHeight <= 0) return null;
  const index = Math.floor(y / scale.laneHeight);
  return index < trackCount ? index : null;
}

/**
 * Snap a row to the editing grid.
 *
 * `division` is in rows: 1 is every row, 4 a beat at the default subdivision,
 * 16 a bar. Zero or less means no snapping, which is what a fine drag wants.
 */
export function snapRow(row: number, division: number): number {
  if (division <= 0) return Math.round(row);
  return Math.round(row / division) * division;
}

export interface ClipRect {
  left: number;
  width: number;
  top: number;
  height: number;
}

/** The rectangle a clip occupies, with a floor so a one-row clip is still clickable. */
export function clipRect(
  startRow: number,
  endRow: number,
  trackIndex: number,
  scale: ArrangementScale,
): ClipRect {
  const left = rowToX(startRow, scale);
  const width = Math.max(MIN_CLIP_WIDTH_PX, rowToX(Math.max(endRow, startRow), scale) - left);
  return { left, width, top: laneTop(trackIndex, scale), height: scale.laneHeight };
}

/**
 * Where a pattern's repeat boundaries fall inside a clip.
 *
 * These are the "regular boundaries for repetition" that make a loop legible:
 * without them, a clip looping eight times is one long featureless block.
 * The clip's own start is not included — its left edge already draws it.
 */
export function repeatBoundaries(
  startRow: number,
  endRow: number,
  patternLengthRows: number,
): number[] {
  if (patternLengthRows <= 0 || endRow <= startRow) return [];

  const boundaries: number[] = [];
  for (let row = startRow + patternLengthRows; row < endRow; row += patternLengthRows) {
    boundaries.push(row);
  }
  return boundaries;
}

export interface RulerMark {
  row: number;
  /** One-based bar number, for the label. */
  bar: number;
  /** Bars get a label and a brighter line; beats get neither. */
  isBar: boolean;
}

/**
 * Ticks for the ruler over a visible row range.
 *
 * Beat ticks are dropped once they would be closer together than
 * `minSpacingPx`, so zooming out thins the ruler instead of turning it into a
 * solid band.
 */
export function rulerMarks(
  fromRow: number,
  toRow: number,
  scale: ArrangementScale,
  minSpacingPx = 8,
): RulerMark[] {
  const perBar = Math.max(1, scale.rowsPerBar);
  const marks: RulerMark[] = [];
  if (toRow <= fromRow) return marks;

  // Step up through whole-bar multiples until the labels have room.
  let step = 1;
  while (step * scale.pixelsPerRow < minSpacingPx && step < perBar) step *= 2;
  if (step * scale.pixelsPerRow < minSpacingPx) {
    step = perBar;
    while (step * scale.pixelsPerRow < minSpacingPx) step *= 2;
  }

  const first = Math.floor(fromRow / step) * step;
  for (let row = first; row <= toRow; row += step) {
    if (row < 0) continue;
    marks.push({ row, bar: Math.floor(row / perBar) + 1, isBar: row % perBar === 0 });
  }
  return marks;
}

/** Total pixel width of an arrangement, with a little room past the end. */
export function arrangementWidth(songEndRow: number, scale: ArrangementScale, trailingBars = 1): number {
  return rowToX(songEndRow + trailingBars * scale.rowsPerBar, scale);
}
