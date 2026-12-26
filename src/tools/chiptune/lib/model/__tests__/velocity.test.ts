/**
 * The velocity of the notes that are selected, as the pattern's toolbar shows it.
 */
import { makeNote } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { formatVelocity, selectionVelocity } from "../velocity";

const NOTES = [makeNote({ id: "a", velocity: 1 }), makeNote({ id: "b", velocity: 0.5 }), makeNote({ id: "c", velocity: 0.5 })];

describe("selectionVelocity", () => {
  it("is nothing with no note selected, or none that is in the pattern", () => {
    expect(selectionVelocity(NOTES, new Set())).toBeNull();
    expect(selectionVelocity(NOTES, new Set(["gone"]))).toBeNull();
  });

  it("is the velocity the selected notes share", () => {
    expect(selectionVelocity(NOTES, new Set(["b", "c"]))).toEqual({ velocity: 0.5, mixed: false });
    expect(selectionVelocity(NOTES, new Set(["a"]))).toEqual({ velocity: 1, mixed: false });
  });

  it("is the loudest of them where they differ, and says that they do", () => {
    expect(selectionVelocity(NOTES, new Set(["a", "b"]))).toEqual({ velocity: 1, mixed: true });
  });
});

describe("formatVelocity", () => {
  it("is a whole number of percent", () => {
    expect(formatVelocity(0.5)).toBe("50%");
    expect(formatVelocity(1)).toBe("100%");
    expect(formatVelocity(0.333)).toBe("33%");
  });
});
