/**
 * Turning the live canvas SVG into a standalone document for export.
 *
 * The canvas marks three things for this module:
 * - the `<svg>` itself with `data-schematic-canvas`, so the exporter never
 *   has to guess which SVG on the page is the schematic;
 * - the pan/zoom group with `data-export-root`, whose transform is dropped so
 *   the export is at scale 1 whatever the view was;
 * - everything that is screen furniture (grid, interaction layer, selection
 *   handles) with `data-export-exclude`, which is removed from the copy.
 */

export const SCHEMATIC_CANVAS_ATTR = "data-schematic-canvas";
export const EXPORT_ROOT_ATTR = "data-export-root";
export const EXPORT_EXCLUDE_ATTR = "data-export-exclude";

export interface ExportViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const EXPORT_BACKGROUND = "#0f172a";

/**
 * A detached copy of `source` framed on `viewBox` at scale 1, with the screen
 * furniture removed and an opaque background behind the drawing. The source
 * is not touched.
 */
export function prepareSvgForExport(source: SVGSVGElement, viewBox: ExportViewBox): SVGSVGElement {
  const svg = source.cloneNode(true) as SVGSVGElement;

  svg.querySelectorAll(`[${EXPORT_EXCLUDE_ATTR}]`).forEach((node) => node.remove());
  svg.querySelectorAll(`[${EXPORT_ROOT_ATTR}]`).forEach((node) => node.removeAttribute("transform"));

  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("viewBox", `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`);
  svg.setAttribute("width", String(viewBox.width));
  svg.setAttribute("height", String(viewBox.height));
  svg.removeAttribute("style");

  const background = svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "rect");
  background.setAttribute("x", String(viewBox.x));
  background.setAttribute("y", String(viewBox.y));
  background.setAttribute("width", String(viewBox.width));
  background.setAttribute("height", String(viewBox.height));
  background.setAttribute("fill", EXPORT_BACKGROUND);
  svg.insertBefore(background, svg.firstChild);

  return svg;
}
