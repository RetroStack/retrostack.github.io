/**
 * Picking a setting off the sheet
 *
 * Four of the image importer's settings can be taken from clicks on the source
 * image instead of typed: the offset of the first character (one click), the
 * size of a source pixel (two corners of one pixel), the gap between
 * characters (two pairs of points, one across and one down), and where the
 * alignment lines start (one click). This is what each click does, as a
 * function of the pick so far; the page holds the state and reads the mouse.
 *
 * @module tools/character-editor/lib/import/imagePicker
 */
import type { ImageImportOptions } from "@/tools/character-editor/lib/import/imageImport";

/** The setting being picked, or `null` when no pick is under way. */
export type PickerMode = "offset" | "pixelSize" | "gap" | "gridLineOffset" | null;

/** A place on the source image, in its pixels. */
export interface PickerPoint {
  x: number;
  y: number;
}

export interface PickerState {
  mode: PickerMode;
  /** The click that is awaited: 1 for the first. 0 when no pick is under way. */
  step: number;
  /** The clicks made so far. */
  points: PickerPoint[];
}

/** No pick under way. */
export const IDLE_PICKER: PickerState = { mode: null, step: 0, points: [] };

/** A pick of `mode`, awaiting its first click. */
export function startedPicker(mode: PickerMode): PickerState {
  return { mode, step: 1, points: [] };
}

/** What a click leaves: the pick as it now stands, and whatever the click settled. */
export interface PickerOutcome {
  picker: PickerState;
  /** Import options the click settled. */
  options?: Partial<Pick<ImageImportOptions, "offsetX" | "offsetY" | "pixelWidth" | "pixelHeight" | "gapX" | "gapY">>;
  /** Where the alignment lines now start. It is not an import option: it changes nothing that is read. */
  gridLineOffset?: PickerPoint;
}

/** A click at `point` during the pick `state`. A click that the pick has no use for leaves `state` as it is. */
export function advancePicker(state: PickerState, point: PickerPoint): PickerOutcome {
  const { x, y } = point;
  const collected = [...state.points, point];

  if (state.mode === "offset") {
    return { picker: IDLE_PICKER, options: { offsetX: x, offsetY: y } };
  }

  if (state.mode === "pixelSize") {
    // The top-left corner of a pixel, then its bottom-right corner.
    if (state.step === 1) return { picker: { mode: "pixelSize", step: 2, points: collected } };
    if (state.step === 2) {
      const first = state.points[0];
      return {
        picker: IDLE_PICKER,
        options: { pixelWidth: Math.max(1, Math.abs(x - first.x)), pixelHeight: Math.max(1, Math.abs(y - first.y)) },
      };
    }
  }

  if (state.mode === "gap") {
    if (state.step < 4) return { picker: { mode: "gap", step: state.step + 1, points: collected } };
    if (state.step === 4) {
      // The first two points span the gap across, the third and this one the gap down.
      const [acrossFrom, acrossTo, downFrom] = state.points;
      return { picker: IDLE_PICKER, options: { gapX: Math.abs(acrossTo.x - acrossFrom.x), gapY: Math.abs(y - downFrom.y) } };
    }
  }

  if (state.mode === "gridLineOffset") {
    return { picker: IDLE_PICKER, gridLineOffset: { x, y } };
  }

  return { picker: state };
}

/** What to ask for next, or `null` when no click is awaited. */
export function pickerInstruction(state: PickerState): string | null {
  if (state.mode === "offset") return "Click on the top-left corner of the first character";
  if (state.mode === "pixelSize") {
    if (state.step === 1) return "Click on the top-left corner of a pixel";
    if (state.step === 2) return "Click on the bottom-right corner of the same pixel";
  }
  if (state.mode === "gap") {
    if (state.step === 1) return "Click on a point at the right edge of a character";
    if (state.step === 2) return "Click on the corresponding point at the left edge of the next character";
    if (state.step === 3) return "Click on a point at the bottom edge of a character";
    if (state.step === 4) return "Click on the corresponding point at the top edge of the character below";
  }
  if (state.mode === "gridLineOffset") return "Click where the first grid line intersection should appear";
  return null;
}
