/** @jest-environment jsdom */

/**
 * Export used to clone the canvas SVG as it was on screen: the viewBox was
 * the viewport (so the export showed whatever was panned into view, at the
 * current zoom) and the grid, interaction layer and selection handles came
 * along because the selectors meant to strip them matched nothing.
 */

import { EXPORT_BACKGROUND, prepareSvgForExport } from "@/tools/logic/lib/svg-export";

function canvasSvg(): SVGSVGElement {
  const host = document.createElement("div");
  host.innerHTML = `
    <svg data-schematic-canvas width="100%" height="100%" style="display: block">
      <defs><pattern id="grid"></pattern></defs>
      <g data-export-root transform="translate(120, 30) scale(0.5)">
        <rect data-export-exclude fill="url(#grid)" x="-10000" y="-10000" width="20000" height="20000"></rect>
        <g class="devices-layer"><rect x="10" y="10" width="60" height="40" fill="#fff"></rect></g>
        <g class="interaction-layer" data-export-exclude><line x1="0" y1="0" x2="5" y2="5"></line></g>
        <rect data-export-exclude class="handle" x="0" y="0" width="8" height="8"></rect>
      </g>
    </svg>`;
  return host.querySelector("svg")!;
}

describe("prepareSvgForExport", () => {
  const viewBox = { x: -10, y: -10, width: 100, height: 80 };

  it("frames the content at scale 1, not the viewport", () => {
    const svg = prepareSvgForExport(canvasSvg(), viewBox);
    expect(svg.getAttribute("viewBox")).toBe("-10 -10 100 80");
    expect(svg.getAttribute("width")).toBe("100");
    expect(svg.getAttribute("height")).toBe("80");
    expect(svg.querySelector("[data-export-root]")!.hasAttribute("transform")).toBe(false);
  });

  it("drops the grid, the interaction layer and the handles, keeps the drawing", () => {
    const svg = prepareSvgForExport(canvasSvg(), viewBox);
    expect(svg.querySelectorAll("[data-export-exclude]")).toHaveLength(0);
    expect(svg.querySelector(".interaction-layer")).toBeNull();
    expect(svg.querySelector(".handle")).toBeNull();
    expect(svg.querySelector(".devices-layer rect")).not.toBeNull();
  });

  it("paints an opaque background behind the drawing and leaves the source alone", () => {
    const source = canvasSvg();
    const svg = prepareSvgForExport(source, viewBox);
    const background = svg.firstElementChild as SVGRectElement;
    expect(background.tagName).toBe("rect");
    expect(background.getAttribute("fill")).toBe(EXPORT_BACKGROUND);
    expect(background.getAttribute("width")).toBe("100");
    expect(svg.getAttribute("xmlns")).toBe("http://www.w3.org/2000/svg");
    // The live canvas is untouched.
    expect(source.querySelectorAll("[data-export-exclude]")).toHaveLength(3);
    expect(source.querySelector("[data-export-root]")!.getAttribute("transform")).toContain("scale(0.5)");
  });
});
