/**
 * Picking a setting off the sheet: what each click settles.
 */
import {
  advancePicker,
  IDLE_PICKER,
  pickerInstruction,
  startedPicker,
  type PickerMode,
  type PickerPoint,
  type PickerState,
} from "@/tools/character-editor/lib/import/imagePicker";

/** Every click of a pick, in turn: the outcome of each. */
function clicks(mode: PickerMode, points: PickerPoint[]) {
  let picker = startedPicker(mode);
  return points.map((point) => {
    const outcome = advancePicker(picker, point);
    picker = outcome.picker;
    return outcome;
  });
}
const at = (x: number, y: number): PickerPoint => ({ x, y });

describe("advancePicker", () => {
  it("takes the offset of the first character from one click", () => {
    expect(clicks("offset", [at(12, 7)])).toEqual([{ picker: IDLE_PICKER, options: { offsetX: 12, offsetY: 7 } }]);
  });

  it("takes the pixel size from two corners, whichever way round they are clicked", () => {
    const [first, second] = clicks("pixelSize", [at(10, 10), at(13, 15)]);
    expect(first).toEqual({ picker: { mode: "pixelSize", step: 2, points: [at(10, 10)] } });
    expect(second).toEqual({ picker: IDLE_PICKER, options: { pixelWidth: 3, pixelHeight: 5 } });

    expect(clicks("pixelSize", [at(13, 15), at(10, 10)])[1].options).toEqual({ pixelWidth: 3, pixelHeight: 5 });
  });

  it("never takes a pixel of no width or no height", () => {
    expect(clicks("pixelSize", [at(4, 4), at(4, 4)])[1].options).toEqual({ pixelWidth: 1, pixelHeight: 1 });
    expect(clicks("pixelSize", [at(4, 4), at(4, 9)])[1].options).toEqual({ pixelWidth: 1, pixelHeight: 5 });
  });

  it("takes the gap across from the first pair of points and the gap down from the second", () => {
    const outcomes = clicks("gap", [at(7, 100), at(10, 200), at(300, 7), at(400, 12)]);

    expect(outcomes.slice(0, 3).map((outcome) => outcome.picker.step)).toEqual([2, 3, 4]);
    expect(outcomes.slice(0, 3).every((outcome) => outcome.options === undefined)).toBe(true);
    expect(outcomes[2].picker.points).toEqual([at(7, 100), at(10, 200), at(300, 7)]);
    // Only the first pair's x and the second pair's y count: the points need not be level.
    expect(outcomes[3]).toEqual({ picker: IDLE_PICKER, options: { gapX: 3, gapY: 5 } });
  });

  it("takes a gap of nought where the characters touch", () => {
    expect(clicks("gap", [at(8, 0), at(8, 0), at(0, 8), at(0, 8)])[3].options).toEqual({ gapX: 0, gapY: 0 });
  });

  it("takes the start of the alignment lines from one click, and no import option", () => {
    expect(clicks("gridLineOffset", [at(5, 9)])).toEqual([{ picker: IDLE_PICKER, gridLineOffset: at(5, 9) }]);
  });

  it("leaves things as they are when no pick is under way", () => {
    expect(advancePicker(IDLE_PICKER, at(1, 1))).toEqual({ picker: IDLE_PICKER });
  });

  it("leaves a pick that is past its last click as it is", () => {
    const pastPixelSize: PickerState = { mode: "pixelSize", step: 3, points: [at(1, 1), at(2, 2)] };
    const pastGap: PickerState = { mode: "gap", step: 5, points: [at(1, 1), at(2, 2), at(3, 3), at(4, 4)] };

    expect(advancePicker(pastPixelSize, at(9, 9))).toEqual({ picker: pastPixelSize });
    expect(advancePicker(pastGap, at(9, 9))).toEqual({ picker: pastGap });
  });
});

describe("pickerInstruction", () => {
  it.each<[PickerMode, number, string]>([
    ["offset", 1, "Click on the top-left corner of the first character"],
    ["pixelSize", 1, "Click on the top-left corner of a pixel"],
    ["pixelSize", 2, "Click on the bottom-right corner of the same pixel"],
    ["gap", 1, "Click on a point at the right edge of a character"],
    ["gap", 2, "Click on the corresponding point at the left edge of the next character"],
    ["gap", 3, "Click on a point at the bottom edge of a character"],
    ["gap", 4, "Click on the corresponding point at the top edge of the character below"],
    ["gridLineOffset", 1, "Click where the first grid line intersection should appear"],
  ])("for %s, click %i, asks for the point that settles it", (mode, step, text) => {
    expect(pickerInstruction({ mode, step, points: [] })).toBe(text);
  });

  it("asks for nothing when no click is awaited", () => {
    expect(pickerInstruction(IDLE_PICKER)).toBeNull();
    expect(pickerInstruction({ mode: "pixelSize", step: 3, points: [] })).toBeNull();
    expect(pickerInstruction({ mode: "gap", step: 5, points: [] })).toBeNull();
  });
});
