import { isImeComposing } from "../composition";

describe("isImeComposing", () => {
  it("is true for a React key event its native event marks as composing", () => {
    expect(isImeComposing({ nativeEvent: { isComposing: true }, keyCode: 13 })).toBe(true);
  });

  it("is true for a DOM key event marked as composing", () => {
    expect(isImeComposing(new KeyboardEvent("keydown", { key: "Enter", isComposing: true }))).toBe(true);
  });

  // Safari: the composition has just ended, and only the key code says whose key it was.
  it("is true for the key code an input method gives a key it has taken", () => {
    expect(isImeComposing({ nativeEvent: { isComposing: false }, keyCode: 229 })).toBe(true);
  });

  it("is false for an ordinary key press", () => {
    expect(isImeComposing({ nativeEvent: { isComposing: false }, keyCode: 13 })).toBe(false);
    expect(isImeComposing(new KeyboardEvent("keydown", { key: "Enter" }))).toBe(false);
  });
});
