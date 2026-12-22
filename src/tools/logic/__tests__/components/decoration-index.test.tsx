/** @jest-environment jsdom */

/**
 * Every decoration type must render on the canvas and while being drawn.
 * Before the index existed, the draw preview and the layer dispatched through
 * switches whose `default:` branch returned null, so a type could be added
 * without either - bezier and image had no draw preview at all.
 */

import { fireEvent, render } from "@testing-library/react";
import { DECORATION_DEFINITIONS, getDecorationDefinition } from "@/tools/logic/components/decorations/decoration-index";
import { DECORATION_GEOMETRY } from "@/tools/logic/lib/decoration-geometry";
import { DecorationDrawPreview } from "@/tools/logic/components/decorations/DecorationDrawPreview";
import type { Decoration, DecorationType } from "@/tools/logic/lib/types";

// The bezier component reads bezier edit mode from the schematic context.
jest.mock("@/tools/logic/lib/SchematicContext", () => ({
  useSchematicMode: () => ({ bezierEditMode: false }),
  useSchematicDocument: () => ({ addBezierPoint: jest.fn(), removeBezierPoint: jest.fn() }),
}));

// jsdom does not implement SVG geometry; the text component measures itself with getBBox.
beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

const style = { strokeColor: "#abcdef", strokeWidth: 2, opacity: 1 };

const samples: Decoration[] = [
  { id: "R1", type: "line", style, start: { x: 0, y: 0 }, end: { x: 50, y: 50 } },
  { id: "R2", type: "rectangle", style, position: { x: 10, y: 10 }, width: 40, height: 30 },
  { id: "R3", type: "circle", style, center: { x: 30, y: 30 }, radius: 15 },
  { id: "R4", type: "ellipse", style, center: { x: 30, y: 30 }, radiusX: 20, radiusY: 10 },
  { id: "R5", type: "text", style, position: { x: 5, y: 20 }, text: "label", fontSize: 12, fontFamily: "sans-serif" },
  {
    id: "R6",
    type: "bezier",
    style,
    start: { x: 0, y: 0 },
    end: { x: 60, y: 0 },
    controlPoint1: { x: 20, y: -20 },
    controlPoint2: { x: 40, y: 20 },
  },
  { id: "R7", type: "image", style, position: { x: 0, y: 0 }, width: 80, height: 40, imageData: "data:image/png;base64,iVBORw0KGgo=" },
];

const types = Object.keys(DECORATION_GEOMETRY) as DecorationType[];

describe("decoration index", () => {
  it("has an entry for every geometry entry, sharing the geometry object", () => {
    expect(Object.keys(DECORATION_DEFINITIONS).sort()).toEqual([...types].sort());
    for (const type of types) {
      expect(DECORATION_DEFINITIONS[type].geometry).toBe(DECORATION_GEOMETRY[type]);
    }
  });

  it.each(samples.map((d) => [d.type, d] as const))("renders a %s decoration on the canvas", (_type, decoration) => {
    const { Component } = getDecorationDefinition(decoration);
    const { container } = render(
      <svg>
        <Component decoration={decoration} isSelected={true} />
      </svg>
    );
    expect(container.querySelector("svg")!.childElementCount).toBeGreaterThan(0);
  });

  it.each(samples.map((d) => [d.type, d] as const))("marks a selected %s's highlight and handles for export exclusion", (_type, decoration) => {
    const { Component } = getDecorationDefinition(decoration);
    const { container } = render(
      <svg>
        <Component decoration={decoration} isSelected={true} />
      </svg>
    );
    const excluded = container.querySelectorAll("[data-export-exclude]");
    expect(excluded.length).toBeGreaterThan(0);
    excluded.forEach((node) => node.remove());
    // The selection blue must be gone with them; the decoration itself stays.
    expect(container.innerHTML).not.toContain("#3b82f6");
    expect(container.querySelector("svg")!.childElementCount).toBeGreaterThan(0);
  });

  it("gives a selected circle one radius handle and an ellipse two, reporting each by name", () => {
    const onResizeStart = jest.fn();
    for (const [decoration, expected] of [
      [samples[2], ["radius"]],
      [samples[3], ["radiusX", "radiusY"]],
    ] as const) {
      const { Component } = getDecorationDefinition(decoration);
      const { container, unmount } = render(
        <svg>
          <Component decoration={decoration} isSelected={true} onResizeStart={onResizeStart} />
        </svg>
      );
      const handles = container.querySelectorAll("rect[data-export-exclude]");
      expect(handles).toHaveLength(expected.length);
      handles.forEach((handle) => fireEvent.mouseDown(handle));
      expect(onResizeStart.mock.calls.map((call) => call[1])).toEqual(expected);
      onResizeStart.mockClear();
      unmount();
    }
  });

  // Text has no handles, and the curve's show only in an edit mode this file's context does not give.
  const resizable = samples.filter((d) => d.type !== "text" && d.type !== "bezier");
  it.each(resizable.map((d) => [d.type, d] as const))("draws no resize handle on a selected %s that is locked", (_type, decoration) => {
    // The image and the curve hid theirs; the rectangle, the circle, the
    // ellipse and the line drew them, and they worked.
    const { Component } = getDecorationDefinition(decoration);
    const onResizeStart = jest.fn();
    const handlesOf = (locked: boolean) => {
      const { container, unmount } = render(
        <svg>
          <Component decoration={{ ...decoration, locked }} isSelected={true} onResizeStart={onResizeStart} />
        </svg>
      );
      const handles = [...container.querySelectorAll("rect, circle")].filter((node) => (node as SVGElement).style.cursor !== "");
      handles.forEach((handle) => fireEvent.mouseDown(handle));
      unmount();
      return handles.length;
    };

    expect(handlesOf(false)).toBeGreaterThan(0);
    expect(onResizeStart).toHaveBeenCalled();
    onResizeStart.mockClear();

    expect(handlesOf(true)).toBe(0);
    expect(onResizeStart).not.toHaveBeenCalled();
  });

  it.each(types)("renders a %s draw preview", (type) => {
    const { container } = render(
      <svg>
        <DecorationDrawPreview
          drawState={{ isDrawing: true, tool: type, startPoint: { x: 10, y: 10 }, currentPoint: { x: 70, y: 50 } }}
          style={style}
        />
      </svg>
    );
    const preview = container.querySelector("svg")!;
    expect(preview.childElementCount).toBeGreaterThan(0);
    expect(preview.innerHTML).toContain("#abcdef");
  });

  // The ellipse's preview floored a radius at 5 and the image's drew the raw
  // drag, where what is created floors at 10 and at 50 by 50: the shape
  // jumped to another size when the mouse came up.
  it("previews the ellipse a drag along one axis creates, not a flatter one", () => {
    const startPoint = { x: 100, y: 100 };
    const currentPoint = { x: 160, y: 100 };
    const { container } = render(
      <svg>
        <DecorationDrawPreview drawState={{ isDrawing: true, tool: "ellipse", startPoint, currentPoint }} style={style} />
      </svg>
    );
    const created = DECORATION_GEOMETRY.ellipse.createFromDraw(startPoint, currentPoint, style);
    const ellipse = container.querySelector("ellipse")!;

    expect(created).toMatchObject({ radiusX: 60, radiusY: 10 });
    expect([ellipse.getAttribute("rx"), ellipse.getAttribute("ry")]).toEqual(["60", "10"]);
  });

  it("previews the frame an image gets, which is never under 50 by 50", () => {
    const startPoint = { x: 100, y: 100 };
    const currentPoint = { x: 130, y: 120 };
    const { container } = render(
      <svg>
        <DecorationDrawPreview drawState={{ isDrawing: true, tool: "image", startPoint, currentPoint }} style={style} />
      </svg>
    );
    const created = DECORATION_GEOMETRY.image.createFromDraw(startPoint, currentPoint, style);
    const frame = container.querySelector("rect")!;

    expect(created).toMatchObject({ position: { x: 100, y: 100 }, width: 50, height: 50 });
    expect(["x", "y", "width", "height"].map((name) => frame.getAttribute(name))).toEqual(["100", "100", "50", "50"]);
  });

  it("renders nothing while no drawing is in progress", () => {
    const { container } = render(
      <svg>
        <DecorationDrawPreview drawState={{ isDrawing: false, tool: null, startPoint: null, currentPoint: null }} style={style} />
      </svg>
    );
    expect(container.querySelector("svg")!.childElementCount).toBe(0);
  });
});
