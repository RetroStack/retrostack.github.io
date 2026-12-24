"use client";

/**
 * useSchematicExport Hook
 *
 * Exports the schematic as PNG, SVG or PDF. The export always covers the
 * whole schematic at scale 1 - it is framed on the content bounds, not on
 * whatever the canvas is panned to - and it omits the grid, the interaction
 * layer and selection handles (see core/svg-export.ts for the markers).
 */

import { useState, useCallback } from "react";
import type { ExportOptions } from "@/tools/logic/lib/types";
import { exportViewBox, type Bounds } from "@/tools/logic/lib/content-bounds";
import { prepareSvgForExport } from "@/tools/logic/lib/svg-export";
import { triggerDownload } from "@/core/lib/download";
import { canvasToBlob, rasteriseSvg } from "@/core/lib/canvas";

export interface UseSchematicExportOptions {
  /** The live canvas SVG, or null when there is none on screen. */
  getSvg: () => SVGSVGElement | null;
  /** The box around everything drawn, or null for an empty schematic. */
  getContentBounds: () => Bounds | null;
}

export interface UseSchematicExportReturn {
  exportPNG: (options: ExportOptions) => Promise<void>;
  exportSVG: (options: ExportOptions) => Promise<void>;
  exportPDF: (options: ExportOptions) => Promise<void>;
  /** The export as a file, without saving it. */
  buildExport: (options: ExportOptions) => Promise<{ blob: Blob; name: string }>;
  isExporting: boolean;
}

const SVG_NAMESPACE_HEADER =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n';

/**
 * Why an export cannot be made, as the dialog shows it after "Export failed:"
 * and as an agent's call is answered. Each says what the reader can do.
 */
const NO_CANVAS = "The schematic is not on the page. Close this dialog and try again.";
const EMPTY_SHEET = "The sheet is empty, so there is nothing to export.";
const NOT_DRAWN = "Your browser could not draw the image; try SVG instead.";

/** The schematic as pixels, for PNG and PDF. SVG needs none, which is why it is the way out. */
async function rasterise(svg: SVGSVGElement, width: number, height: number, scale: number): Promise<HTMLCanvasElement> {
  try {
    return await rasteriseSvg(svg, width, height, scale);
  } catch (cause) {
    throw new Error(NOT_DRAWN, { cause });
  }
}

/**
 * Hook for exporting schematic to various formats
 */
export function useSchematicExport({ getSvg, getContentBounds }: UseSchematicExportOptions): UseSchematicExportReturn {
  const [isExporting, setIsExporting] = useState(false);

  /** The export document framed on the content, plus its size at scale 1. */
  const prepare = useCallback(
    (padding: number) => {
      const source = getSvg();
      if (!source) throw new Error(NO_CANVAS);
      const bounds = getContentBounds();
      if (!bounds) throw new Error(EMPTY_SHEET);
      const viewBox = exportViewBox(bounds, padding);
      return { svg: prepareSvgForExport(source, viewBox), width: viewBox.width, height: viewBox.height };
    },
    [getSvg, getContentBounds]
  );

  /** The export as a file, without saving it: the canvas framed on its content, as the dialog's options say. */
  const buildExport = useCallback(
    async (options: ExportOptions): Promise<{ blob: Blob; name: string }> => {
      switch (options.format) {
        case "png": {
          const { svg, width, height } = prepare(options.padding ?? 20);
          const canvas = await rasterise(svg, width, height, options.scale ?? 2);
          return { blob: await canvasToBlob(canvas, "image/png", NOT_DRAWN), name: "schematic.png" };
        }
        case "svg": {
          const { svg } = prepare(options.padding ?? 20);
          const svgString = SVG_NAMESPACE_HEADER + new XMLSerializer().serializeToString(svg);
          return { blob: new Blob([svgString], { type: "image/svg+xml;charset=utf-8" }), name: "schematic.svg" };
        }
        case "pdf": {
          const pixelsPerMm = options.pixelsPerMm ?? 3.78;
          const pageSize = options.pageSize ?? "a4";
          const { svg, width, height } = prepare(options.padding ?? 20);

          const { jsPDF } = await import("jspdf");
          const canvas = await rasterise(svg, width, height, 2);

          const widthMm = width / pixelsPerMm;
          const heightMm = height / pixelsPerMm;
          let pdfWidth: number;
          let pdfHeight: number;
          if (pageSize === "a4") {
            pdfWidth = 297;
            pdfHeight = 210;
          } else if (pageSize === "letter") {
            pdfWidth = 279.4;
            pdfHeight = 215.9;
          } else {
            pdfWidth = widthMm + 20;
            pdfHeight = heightMm + 20;
          }
          // The orientation that the page's own sides have. A page taller
          // than wide had its sides swapped here to name the larger first,
          // which the library swaps back for a portrait page; but the
          // drawing was then centred on the swapped sides, and most of a
          // tall drawing fell off its "Fit to Content" page.
          const orientation: "portrait" | "landscape" = pdfWidth < pdfHeight ? "portrait" : "landscape";

          const pdf = new jsPDF({ orientation, unit: "mm", format: pageSize === "custom" ? [pdfWidth, pdfHeight] : pageSize });
          pdf.addImage(canvas.toDataURL("image/png", 1.0), "PNG", (pdfWidth - widthMm) / 2, (pdfHeight - heightMm) / 2, widthMm, heightMm);
          return { blob: pdf.output("blob"), name: "schematic.pdf" };
        }
      }
    },
    [prepare]
  );

  /** Build the export and save it, as the dialog's Export does. */
  const exportAs = useCallback(
    async (options: ExportOptions) => {
      setIsExporting(true);
      try {
        const { blob, name } = await buildExport(options);
        triggerDownload(blob, name);
      } finally {
        setIsExporting(false);
      }
    },
    [buildExport]
  );

  const exportPNG = useCallback((options: ExportOptions) => exportAs({ ...options, format: "png" }), [exportAs]);
  const exportSVG = useCallback((options: ExportOptions) => exportAs({ ...options, format: "svg" }), [exportAs]);
  const exportPDF = useCallback((options: ExportOptions) => exportAs({ ...options, format: "pdf" }), [exportAs]);

  return { exportPNG, exportSVG, exportPDF, buildExport, isExporting };
}
