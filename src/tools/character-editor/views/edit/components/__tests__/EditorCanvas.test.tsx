/**
 * Ctrl or Cmd with the wheel zooms the character canvas, and only the canvas.
 *
 * The handler sat on React's `onWheel`. React listens for wheel events at its
 * root as a passive listener, where `preventDefault` does nothing: the canvas
 * zoomed and the whole page zoomed with it, a trackpad pinch included.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacter } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { EditorCanvas } from "../EditorCanvas";

const CONFIG: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

function mount(zoom = 20) {
  const zooms: number[] = [];
  render(<EditorCanvas character={createMockCharacter(8, 8, "empty")} config={CONFIG} zoom={zoom} minZoom={8} maxZoom={40} onZoomChange={(next) => zooms.push(next)} />);
  return { zooms, canvas: screen.getByTestId("editor-canvas") };
}

/** A wheel event as a browser sends it: one the page may refuse. */
const wheel = (target: Element, init: WheelEventInit) => {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
  fireEvent(target, event);
  return event;
};

describe("the wheel over the character canvas", () => {
  it("zooms the canvas with Ctrl held, and keeps the page from zooming too", () => {
    const { zooms, canvas } = mount(20);

    const out = wheel(canvas, { deltaY: 120, ctrlKey: true });
    const back = wheel(canvas, { deltaY: -120, metaKey: true });

    expect(zooms).toEqual([16, 24]);
    expect(out.defaultPrevented).toBe(true);
    expect(back.defaultPrevented).toBe(true);
  });

  it("leaves a plain wheel to scroll the page", () => {
    const { zooms, canvas } = mount(20);

    const scroll = wheel(canvas, { deltaY: 120 });

    expect(zooms).toEqual([]);
    expect(scroll.defaultPrevented).toBe(false);
  });

  it("stops at the ends of the zoom, still keeping the wheel from the page", () => {
    const { zooms, canvas } = mount(40);

    const more = wheel(canvas, { deltaY: -120, ctrlKey: true });

    expect(zooms).toEqual([]);
    expect(more.defaultPrevented).toBe(true);
  });
});
