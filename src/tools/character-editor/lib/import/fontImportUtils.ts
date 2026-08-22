/**
 * Font Import Utilities (browser-free)
 *
 * Option defaults, character ranges, file validation and the debounce helper
 * used by the font import wizard. Nothing here touches the DOM, Workers or
 * opentype.js, so it can be unit-tested directly; the parsing pipeline lives
 * in fontImport.ts.
 */

/**
 * Options for importing from a font file
 */
export interface FontImportOptions {
  /** Character width in pixels */
  charWidth: number;
  /** Character height in pixels */
  charHeight: number;
  /** Start character code (e.g., 32 for ASCII space) */
  startCode: number;
  /** End character code (e.g., 126 for ASCII tilde) */
  endCode: number;
  /** Font size in points for rendering */
  fontSize: number;
  /** Threshold for black/white conversion (0-255) */
  threshold: number;
  /** Whether to center glyphs in their cells */
  centerGlyphs: boolean;
  /** Baseline offset (0 = auto, positive = move up) */
  baselineOffset: number;
}

/**
 * Default font import options
 */
export function getDefaultFontImportOptions(): FontImportOptions {
  return {
    charWidth: 8,
    charHeight: 8,
    startCode: 32, // ASCII space
    endCode: 126, // ASCII tilde (printable ASCII range)
    fontSize: 8,
    threshold: 128,
    centerGlyphs: true,
    baselineOffset: 0,
  };
}

/**
 * Common character ranges for import
 */
export const CHARACTER_RANGES = [
  { name: "Printable ASCII", startCode: 32, endCode: 126, count: 95 },
  { name: "Extended ASCII", startCode: 32, endCode: 255, count: 224 },
  { name: "Uppercase Only", startCode: 65, endCode: 90, count: 26 },
  { name: "Lowercase Only", startCode: 97, endCode: 122, count: 26 },
  { name: "Digits Only", startCode: 48, endCode: 57, count: 10 },
  { name: "Full 256 (with blanks)", startCode: 0, endCode: 255, count: 256 },
];

/**
 * Check if a file is a valid font file
 */
export function isValidFontFile(file: File): boolean {
  const validTypes = [
    "font/ttf",
    "font/otf",
    "font/woff",
    "font/woff2",
    "application/x-font-ttf",
    "application/x-font-otf",
    "application/font-woff",
    "application/font-woff2",
  ];

  // Check MIME type
  if (validTypes.includes(file.type)) return true;

  // Check extension as fallback
  const ext = file.name.toLowerCase().split(".").pop();
  return ["ttf", "otf", "woff", "woff2"].includes(ext || "");
}

/**
 * Get supported font file extensions
 */
export function getSupportedFontExtensions(): string {
  return ".ttf, .otf, .woff, .woff2";
}

/**
 * Get a preview of what characters will be imported
 */
export function getCharacterRangePreview(
  startCode: number,
  endCode: number
): string[] {
  const preview: string[] = [];
  const maxPreview = 20;

  for (let code = startCode; code <= endCode && preview.length < maxPreview; code++) {
    if (code >= 32 && code <= 126) {
      preview.push(String.fromCharCode(code));
    } else if (code < 32) {
      preview.push("·"); // Control character placeholder
    } else {
      preview.push(String.fromCharCode(code));
    }
  }

  if (endCode - startCode >= maxPreview) {
    preview.push("...");
  }

  return preview;
}

// ============================================================================
// Web Worker-based Font Parsing
// ============================================================================

/**
 * Create a debounced version of a function
 */
export function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number
): { call: (...args: Parameters<T>) => void; cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const call = (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, delay);
  };

  const cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return { call, cancel };
}
