/**
 * Character ROM Editor - Multi-ROM Reference Sheet Export
 *
 * Generates multi-page PDF with one reference sheet per character set.
 *
 * @module lib/character-editor/exports/referenceSheetMulti
 */

import type { CharacterSet } from "@/tools/character-editor/lib/types";
import type { ReferenceSheetOptions } from "./types";
import type { ReferenceSheetFormatOptions } from "./wizardTypes";
import { exportToReferenceSheet, exportToReferenceSheetPdf } from "./referenceSheet";
import { jsPDF } from "jspdf";
import JSZip from "jszip";

/**
 * Export multiple character sets to a multi-page PDF
 * Each character set gets its own page in the PDF
 */
export async function exportToMultiPagePdf(
  characterSets: CharacterSet[],
  options: ReferenceSheetFormatOptions
): Promise<Blob> {
  const { referenceSheetOptions } = options;

  // Create PDF
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const maxWidth = 210; // A4 width in mm
  const maxHeight = 297; // A4 height in mm
  const margin = 10; // mm

  for (let i = 0; i < characterSets.length; i++) {
    const cs = characterSets[i];

    // Add new page for subsequent character sets
    if (i > 0) {
      pdf.addPage();
    }

    // Create canvas for this character set
    const sheetOptions: ReferenceSheetOptions = {
      ...referenceSheetOptions,
      title: cs.metadata.name,
    };

    // Generate the reference sheet as a blob and convert to data URL
    const blob = await exportToReferenceSheet(cs.characters, cs.config, sheetOptions);
    const imgData = await blobToDataUrl(blob);

    // Get image dimensions from the blob
    const dimensions = await getImageDimensions(imgData);

    // Calculate scale to fit on page
    const availableWidth = maxWidth - 2 * margin;
    const availableHeight = maxHeight - 2 * margin;

    const scaleX = availableWidth / (dimensions.width / 3.78);
    const scaleY = availableHeight / (dimensions.height / 3.78);
    const pdfScale = Math.min(scaleX, scaleY, 1);

    const pdfWidth = (dimensions.width / 3.78) * pdfScale;
    const pdfHeight = (dimensions.height / 3.78) * pdfScale;

    // Center the image on the page
    const xOffset = margin + (availableWidth - pdfWidth) / 2;
    const yOffset = margin + (availableHeight - pdfHeight) / 2;

    // Add image to PDF
    pdf.addImage(imgData, "PNG", xOffset, yOffset, pdfWidth, pdfHeight);
  }

  return pdf.output("blob");
}

/**
 * Export multiple character sets to separate PNG files in a ZIP archive
 */
export async function exportToReferenceSheetZip(
  characterSets: CharacterSet[],
  options: ReferenceSheetFormatOptions
): Promise<Blob> {
  const zip = new JSZip();
  const { referenceSheetOptions } = options;

  for (const cs of characterSets) {
    const safeName = cs.metadata.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    const sheetOptions: ReferenceSheetOptions = {
      ...referenceSheetOptions,
      title: cs.metadata.name,
    };

    if (referenceSheetOptions.outputFormat === "pdf") {
      const filename = `${safeName}_reference.pdf`;
      const blob = await exportToReferenceSheetPdf(cs.characters, cs.config, sheetOptions);
      zip.file(filename, blob);
    } else {
      const filename = `${safeName}_reference.png`;
      const blob = await exportToReferenceSheet(cs.characters, cs.config, sheetOptions);
      zip.file(filename, blob);
    }
  }

  return await zip.generateAsync({ type: "blob" });
}

/**
 * Convert a Blob to a data URL
 */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to convert blob to data URL"));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Get image dimensions from a data URL
 */
function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.width, height: img.height });
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}
