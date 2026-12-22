/**
 * Font Import Utilities
 *
 * Functions for importing character sets from TTF/OTF/WOFF font files
 * using opentype.js for font parsing
 *
 * Supports:
 * - Web Worker rendering for non-blocking UI
 * - Chunked main-thread fallback with requestIdleCallback
 * - Cancellation of in-flight operations
 *
 * Note: opentype.js is loaded lazily as its own chunk on first use.
 *
 * The browser-free helpers (options, ranges, file validation, debounce) live
 * in fontImportUtils.ts and the Worker construction in fontImportWorkerFactory.ts,
 * so this module's Worker and opentype.js dependencies stay out of the pure
 * code paths that unit tests exercise directly.
 */

import type { Font as OpenTypeFont } from "opentype.js";
import { FONT_SUPPORT_FAILED, fontReadError, parsableFontBytes } from "@/tools/character-editor/lib/import/fontBytes";
import { Character } from "@/tools/character-editor/lib/types";
import type { WorkerRequest, WorkerResponse } from "./fontImportWorker";
import type { FontImportOptions, FontNameTable } from "./fontImportUtils";
import { getFontFamilyName } from "./fontImportUtils";
import { createFontImportWorker } from "./fontImportWorkerFactory";

/**
 * Result of parsing a font
 */
export interface FontParseResult {
  /** Parsed characters */
  characters: Character[];
  /** Font family name */
  fontFamily: string;
  /** Number of successfully imported glyphs */
  importedCount: number;
  /** Number of missing glyphs (replaced with blank) */
  missingCount: number;
}

/**
 * Check if opentype.js is available
 */
export function isOpentypeAvailable(): boolean {
  try {
    // Check if opentype is available (would be imported dynamically)
    return typeof window !== "undefined" && "opentype" in window;
  } catch {
    return false;
  }
}

/** The worker's finding that a font cannot be read, as distinct from the worker failing. */
class UnreadableFontError extends Error {}

/**
 * Load a font file and return the opentype font object
 */
export async function loadFontFile(file: File): Promise<OpenTypeFont> {
  // Dynamic import of opentype.js with error handling
  let opentype: typeof import("opentype.js");
  try {
    opentype = await import("opentype.js");
  } catch {
    // The parser is a lazily loaded chunk; a visitor can only retry the load.
    throw new Error(FONT_SUPPORT_FAILED);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      parsableFontBytes(e.target?.result as ArrayBuffer)
        .then((bytes) => resolve(opentype.parse(bytes)))
        .catch((error: unknown) => reject(fontReadError(error)));
    };

    reader.onerror = () => reject(new Error("Failed to read font file"));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Render a single glyph to a character
 */
function renderGlyphToCharacter(
  font: OpenTypeFont,
  charCode: number,
  options: FontImportOptions
): Character {
  const { charWidth, charHeight, fontSize, threshold, centerGlyphs, baselineOffset } = options;

  // Create a canvas for rendering
  const canvas = document.createElement("canvas");
  canvas.width = charWidth;
  canvas.height = charHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    // Return empty character if canvas fails
    return createEmptyCharacter(charWidth, charHeight);
  }

  // Clear canvas with white
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, charWidth, charHeight);

  // Get the glyph
  const glyph = font.charToGlyph(String.fromCharCode(charCode));

  if (!glyph || glyph.index === 0) {
    // Glyph not found, return empty character
    return createEmptyCharacter(charWidth, charHeight);
  }

  // Calculate metrics
  const scale = fontSize / font.unitsPerEm;
  const glyphWidth = (glyph.advanceWidth ?? charWidth / scale) * scale;
  const glyphHeight = (font.ascender - font.descender) * scale;

  // Calculate position
  let x = 0;
  let y = charHeight - (font.descender * scale * -1) + baselineOffset;

  if (centerGlyphs) {
    // Center horizontally
    x = (charWidth - glyphWidth) / 2;
    // Adjust vertical centering
    const verticalOffset = (charHeight - glyphHeight) / 2;
    y = charHeight - (font.descender * scale * -1) - verticalOffset + baselineOffset;
  }

  // Draw the glyph
  ctx.fillStyle = "black";
  const path = glyph.getPath(x, y, fontSize);
  path.fill = "black";
  path.draw(ctx);

  // Convert to pixel data
  const imageData = ctx.getImageData(0, 0, charWidth, charHeight);
  const pixels: boolean[][] = [];

  for (let py = 0; py < charHeight; py++) {
    const row: boolean[] = [];
    for (let px = 0; px < charWidth; px++) {
      const index = (py * charWidth + px) * 4;
      const r = imageData.data[index];
      const g = imageData.data[index + 1];
      const b = imageData.data[index + 2];
      // Use perceived brightness
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
      row.push(brightness < threshold);
    }
    pixels.push(row);
  }

  return { pixels };
}

/**
 * Create an empty character with all pixels off
 */
function createEmptyCharacter(width: number, height: number): Character {
  const pixels: boolean[][] = [];
  for (let y = 0; y < height; y++) {
    pixels.push(new Array(width).fill(false));
  }
  return { pixels };
}

/**
 * Parse a font file into characters
 */
export async function parseFontToCharacters(
  file: File,
  options: FontImportOptions
): Promise<FontParseResult> {
  const font = await loadFontFile(file);

  const fontFamily = getFontFamilyName(font.names as FontNameTable | undefined);

  const characters: Character[] = [];
  let importedCount = 0;
  let missingCount = 0;

  for (let code = options.startCode; code <= options.endCode; code++) {
    const char = renderGlyphToCharacter(font, code, options);
    characters.push(char);

    // Check if glyph was found (has any pixels set)
    const hasPixels = char.pixels.some((row) => row.some((p) => p));
    if (hasPixels) {
      importedCount++;
    } else if (code >= 33) {
      // Only count as missing if it's a printable character (not space/control)
      missingCount++;
    }
  }

  return {
    characters,
    fontFamily,
    importedCount,
    missingCount,
  };
}

/**
 * Singleton worker manager for font parsing
 */
class FontWorkerManager {
  private worker: Worker | null = null;
  private pendingRequests = new Map<
    string,
    {
      resolve: (result: FontParseResult) => void;
      reject: (error: Error) => void;
      onProgress?: (processed: number, total: number) => void;
    }
  >();
  private workerSupported: boolean | null = null;

  /**
   * Check if Web Workers with OffscreenCanvas are supported
   */
  isSupported(): boolean {
    if (this.workerSupported !== null) {
      return this.workerSupported;
    }

    try {
      // Check for Worker and OffscreenCanvas support
      this.workerSupported =
        typeof Worker !== "undefined" &&
        typeof OffscreenCanvas !== "undefined" &&
        typeof window !== "undefined";
    } catch {
      this.workerSupported = false;
    }

    return this.workerSupported;
  }

  /**
   * Get or create the worker instance
   */
  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = createFontImportWorker();

      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data;
        const pending = this.pendingRequests.get(message.id);

        if (!pending) return;

        switch (message.type) {
          case "progress":
            pending.onProgress?.(message.processed, message.total);
            break;

          case "result":
            this.pendingRequests.delete(message.id);
            pending.resolve({
              characters: message.characters,
              fontFamily: message.fontFamily,
              importedCount: message.importedCount,
              missingCount: message.missingCount,
            });
            break;

          case "error":
            this.pendingRequests.delete(message.id);
            pending.reject(message.unreadable ? new UnreadableFontError(message.error) : new Error(message.error));
            break;

          case "cancelled":
            this.pendingRequests.delete(message.id);
            pending.reject(new Error("Cancelled"));
            break;
        }
      };

      this.worker.onerror = (error) => {
        // Reject all pending requests
        for (const [id, pending] of this.pendingRequests) {
          pending.reject(new Error(`Worker error: ${error.message}`));
          this.pendingRequests.delete(id);
        }
        // Reset worker to force recreation on next use
        this.worker = null;
        this.workerSupported = false;
      };
    }

    return this.worker;
  }

  /**
   * Parse font using the worker
   */
  parse(
    fontData: ArrayBuffer,
    options: FontImportOptions,
    onProgress?: (processed: number, total: number) => void
  ): { promise: Promise<FontParseResult>; cancel: () => void } {
    const id = crypto.randomUUID();

    const promise = new Promise<FontParseResult>((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject, onProgress });

      const worker = this.getWorker();
      const request: WorkerRequest = {
        type: "parse",
        id,
        fontData,
        options: {
          charWidth: options.charWidth,
          charHeight: options.charHeight,
          startCode: options.startCode,
          endCode: options.endCode,
          fontSize: options.fontSize,
          threshold: options.threshold,
          centerGlyphs: options.centerGlyphs,
          baselineOffset: options.baselineOffset,
        },
      };

      worker.postMessage(request, [fontData]);
    });

    const cancel = () => {
      const pending = this.pendingRequests.get(id);
      if (pending) {
        this.pendingRequests.delete(id);
        this.worker?.postMessage({ type: "cancel", id });
        pending.reject(new Error("Cancelled"));
      }
    };

    return { promise, cancel };
  }

  /**
   * Terminate the worker
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pendingRequests.clear();
  }
}

// Singleton instance
const workerManager = new FontWorkerManager();

// ============================================================================
// Chunked Main-Thread Fallback
// ============================================================================

/**
 * Parse font with chunked rendering on main thread
 * Uses requestIdleCallback for non-blocking execution
 */
async function parseFontChunked(
  file: File,
  options: FontImportOptions,
  signal: AbortSignal,
  onProgress?: (processed: number, total: number) => void
): Promise<FontParseResult> {
  const font = await loadFontFile(file);

  if (signal.aborted) {
    throw new Error("Cancelled");
  }

  const fontFamily = getFontFamilyName(font.names as FontNameTable | undefined);

  const characters: Character[] = [];
  let importedCount = 0;
  let missingCount = 0;

  const totalChars = options.endCode - options.startCode + 1;
  const CHUNK_SIZE = 8; // Process 8 characters per idle callback

  // Use requestIdleCallback if available, otherwise use setTimeout
  const scheduleChunk = (callback: () => void): number => {
    if (typeof requestIdleCallback !== "undefined") {
      return requestIdleCallback(callback, { timeout: 50 });
    }
    return window.setTimeout(callback, 0);
  };

  const cancelChunk = (id: number): void => {
    if (typeof cancelIdleCallback !== "undefined") {
      cancelIdleCallback(id);
    } else {
      clearTimeout(id);
    }
  };

  return new Promise((resolve, reject) => {
    let currentCode = options.startCode;
    let callbackId: number;

    const processChunk = () => {
      if (signal.aborted) {
        reject(new Error("Cancelled"));
        return;
      }

      const chunkEnd = Math.min(currentCode + CHUNK_SIZE, options.endCode + 1);

      for (let code = currentCode; code < chunkEnd; code++) {
        const char = renderGlyphToCharacter(font, code, options);
        characters.push(char);

        const hasPixels = char.pixels.some((row) => row.some((p) => p));
        if (hasPixels) {
          importedCount++;
        } else if (code >= 33) {
          missingCount++;
        }
      }

      currentCode = chunkEnd;
      const processed = currentCode - options.startCode;
      onProgress?.(processed, totalChars);

      if (currentCode <= options.endCode) {
        callbackId = scheduleChunk(processChunk);
      } else {
        resolve({
          characters,
          fontFamily,
          importedCount,
          missingCount,
        });
      }
    };

    // Start processing
    callbackId = scheduleChunk(processChunk);

    // Handle abort
    signal.addEventListener("abort", () => {
      cancelChunk(callbackId);
      reject(new Error("Cancelled"));
    });
  });
}

// ============================================================================
// Font Parse Controller (Main API)
// ============================================================================

/**
 * Controller for managing font parsing with cancellation support
 */
export class FontParseController {
  private abortController: AbortController | null = null;
  private workerCancel: (() => void) | null = null;
  private cancelled = false;
  private fileReader: FileReader | null = null;

  /**
   * Parse a font file with cancellation support
   * Automatically uses Web Worker if available, falls back to chunked main-thread
   */
  async parse(
    file: File,
    options: FontImportOptions,
    onProgress?: (processed: number, total: number) => void
  ): Promise<FontParseResult> {
    // Reset cancelled state for new parse
    this.cancelled = false;

    // Try worker-based parsing first
    if (workerManager.isSupported()) {
      try {
        const arrayBuffer = await this.readFileAsArrayBuffer(file);

        // Check if cancelled during file read
        if (this.cancelled) {
          throw new Error("Cancelled");
        }

        const { promise, cancel } = workerManager.parse(
          arrayBuffer,
          options,
          onProgress
        );
        this.workerCancel = cancel;

        return await promise;
      } catch (error) {
        // The worker read the font and could not use it: the page's own thread would fare no better.
        if (error instanceof UnreadableFontError) throw error;
        // If worker fails (not cancelled), fall back to main thread
        if (error instanceof Error && error.message !== "Cancelled") {
          console.warn("Worker parsing failed, falling back to main thread:", error);
        } else {
          throw error;
        }
      } finally {
        // Cleared on every outcome, so a failed or cancelled worker parse does
        // not leave the controller reporting itself active.
        this.workerCancel = null;
      }
    }

    // Check if cancelled before starting fallback
    if (this.cancelled) {
      throw new Error("Cancelled");
    }

    // Fall back to chunked main-thread parsing
    this.abortController = new AbortController();
    try {
      return await parseFontChunked(
        file,
        options,
        this.abortController.signal,
        onProgress
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Cancel any in-progress parsing operation
   */
  cancel(): void {
    this.cancelled = true;

    // Cancel file reading if in progress
    if (this.fileReader) {
      this.fileReader.abort();
      this.fileReader = null;
    }

    if (this.workerCancel) {
      this.workerCancel();
      this.workerCancel = null;
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  /**
   * Check if this controller has been cancelled
   */
  isCancelled(): boolean {
    return this.cancelled;
  }

  /**
   * Check if an operation is currently in progress
   */
  isActive(): boolean {
    return (
      this.fileReader !== null ||
      this.workerCancel !== null ||
      this.abortController !== null
    );
  }

  /**
   * Read file as ArrayBuffer with cancellation support
   */
  private readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      // Check if already cancelled
      if (this.cancelled) {
        reject(new Error("Cancelled"));
        return;
      }

      const reader = new FileReader();
      this.fileReader = reader;

      reader.onload = (e) => {
        this.fileReader = null;
        if (this.cancelled) {
          reject(new Error("Cancelled"));
        } else {
          resolve(e.target?.result as ArrayBuffer);
        }
      };

      reader.onerror = () => {
        this.fileReader = null;
        reject(new Error("Failed to read file"));
      };

      reader.onabort = () => {
        this.fileReader = null;
        reject(new Error("Cancelled"));
      };

      reader.readAsArrayBuffer(file);
    });
  }
}

