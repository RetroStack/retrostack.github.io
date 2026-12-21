/** @jest-environment jsdom */

/**
 * Where a rail's tooltip or menu is put: against the window, from the
 * control's rectangle. The rails scroll, and a scrolling box clips what hangs
 * out of it, so nothing here may be placed against the control itself.
 */
import { besideRect, liftIntoWindow } from "@/tools/logic/components/shared/beside";

const rect = (left: number, top: number, width: number, height: number): DOMRect =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1000 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 600 });
});

describe("besideRect", () => {
  const button = rect(940, 200, 40, 40);

  it("is always placed against the window", () => {
    for (const side of ["top", "bottom", "left", "right"] as const) {
      expect(besideRect(button, side, "centre").position).toBe("fixed");
      expect(besideRect(button, side, "start").position).toBe("fixed");
    }
  });

  it("puts a tooltip to the left of a right-rail button, centred on it", () => {
    // 1000 wide, button starts at 940: its left edge is 60 from the window's right, plus the gap.
    expect(besideRect(button, "left", "centre")).toEqual({ position: "fixed", right: 68, top: 220, transform: "translateY(-50%)" });
  });

  it("starts a menu level with the button's top", () => {
    expect(besideRect(button, "left", "start")).toEqual({ position: "fixed", right: 68, top: 200 });
    expect(besideRect(rect(8, 300, 40, 40), "right", "start")).toEqual({ position: "fixed", left: 56, top: 300 });
  });

  it("centres what goes above or below on the button", () => {
    expect(besideRect(button, "bottom", "centre")).toEqual({ position: "fixed", top: 248, left: 960, transform: "translateX(-50%)" });
    // 600 high, button top at 200: its top is 400 from the window's bottom, plus the gap.
    expect(besideRect(button, "top", "centre")).toEqual({ position: "fixed", bottom: 408, left: 960, transform: "translateX(-50%)" });
  });

  it("keeps the distance it is asked for", () => {
    expect(besideRect(button, "right", "centre", 2)).toMatchObject({ left: 982 });
  });
});

describe("liftIntoWindow", () => {
  it("leaves a box that fits where it is", () => {
    expect(liftIntoWindow(rect(700, 100, 160, 200))).toBe(0);
  });

  it("lifts a box by what hangs below the window, less the margin kept at the bottom", () => {
    // Bottom at 700 in a window 600 high with 8 kept free: 108 too low.
    expect(liftIntoWindow(rect(700, 500, 160, 200))).toBe(108);
  });

  it("never lifts a box past the top of the window", () => {
    // Taller than the window: it can rise only until its top is at the margin.
    expect(liftIntoWindow(rect(700, 50, 160, 700))).toBe(42);
  });
});
