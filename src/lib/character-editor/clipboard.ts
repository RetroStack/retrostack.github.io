/**
 * Clipboard Utilities for Character Editor
 *
 * Provides clipboard operations for:
 * - Copy characters as PNG image
 * - Copy characters as C/Assembly code
 * - Paste image from clipboard
 * - Paste hex/code from clipboard
 *
 * @module lib/character-editor/clipboard
 */

import { Character, CharacterSetConfig } from "./types";
import { exportToPng, exportToCHeader, exportToAssembly, PngOptions, CHeaderOptions, AssemblyOptions, getDefaultCHeaderOptions, getDefaultAssemblyOptions, getDefaultPngOptions } from "./exports";
import { parseTextToCharacters, TextParseResult, getDefaultTextImportOptions } from "./import/textImport";

/**
 * Copy a single character to clipboard as PNG image
 */
export async function copyCharacterAsPng(
  character: Character,
  config: CharacterSetConfig,
  options?: Partial<PngOptions>
): Promise<void> {
  const pngOptions: PngOptions = {
    ...getDefaultPngOptions(),
    columns: 1,
    scale: 8,
    showGrid: false,
    ...options,
  };

  const blob = await exportToPng([character], config, pngOptions);
  await copyBlobToClipboard(blob);
}

/**
 * Copy multiple characters to clipboard as PNG image grid
 */
export async function copyCharactersAsPng(
  characters: Character[],
  config: CharacterSetConfig,
  options?: Partial<PngOptions>
): Promise<void> {
  if (characters.length === 0) {
    throw new Error("No characters to copy");
  }

  // Calculate optimal columns based on character count
  const columns = characters.length <= 16 ? characters.length : 16;

  const pngOptions: PngOptions = {
    ...getDefaultPngOptions(),
    columns,
    scale: 4,
    showGrid: true,
    ...options,
  };

  const blob = await exportToPng(characters, config, pngOptions);
  await copyBlobToClipboard(blob);
}

/**
 * Copy characters as C header code to clipboard
 */
export async function copyAsCHeader(
  characters: Character[],
  config: CharacterSetConfig,
  options?: Partial<CHeaderOptions>
): Promise<void> {
  const cOptions: CHeaderOptions = {
    ...getDefaultCHeaderOptions("CHARACTER_DATA"),
    includeGuards: false,
    ...options,
  };

  const code = exportToCHeader(characters, config, cOptions);
  await navigator.clipboard.writeText(code);
}

/**
 * Copy characters as Assembly code to clipboard
 */
export async function copyAsAssembly(
  characters: Character[],
  config: CharacterSetConfig,
  options?: Partial<AssemblyOptions>
): Promise<void> {
  const asmOptions: AssemblyOptions = {
    ...getDefaultAssemblyOptions("character_data"),
    ...options,
  };

  const code = exportToAssembly(characters, config, asmOptions);
  await navigator.clipboard.writeText(code);
}

/**
 * Copy code to clipboard with specified format
 */
export async function copyAsCode(
  characters: Character[],
  config: CharacterSetConfig,
  format: "c-header" | "assembly"
): Promise<void> {
  if (format === "c-header") {
    await copyAsCHeader(characters, config);
  } else {
    await copyAsAssembly(characters, config);
  }
}

/**
 * Paste image from clipboard and return as ImageData
 * Returns null if clipboard doesn't contain an image
 */
export async function pasteImageFromClipboard(): Promise<ImageData | null> {
  try {
    const clipboardItems = await navigator.clipboard.read();

    for (const item of clipboardItems) {
      // Look for image types
      for (const type of item.types) {
        if (type.startsWith("image/")) {
          const blob = await item.getType(type);
          return await blobToImageData(blob);
        }
      }
    }

    return null;
  } catch {
    // Clipboard API not supported or permission denied
    return null;
  }
}

/**
 * Paste text from clipboard and parse as hex/code
 * Returns null if clipboard doesn't contain parseable text
 */
export async function pasteCodeFromClipboard(
  config: CharacterSetConfig
): Promise<TextParseResult | null> {
  try {
    const text = await navigator.clipboard.readText();
    if (!text.trim()) {
      return null;
    }

    const options = {
      ...getDefaultTextImportOptions(),
      charWidth: config.width,
      charHeight: config.height,
      padding: config.padding,
      bitDirection: config.bitDirection,
      byteOrder: config.byteOrder,
    };

    const result = parseTextToCharacters(text, options);
    if (result.error || result.characters.length === 0) {
      return null;
    }

    return result;
  } catch {
    // Clipboard API not supported or permission denied
    return null;
  }
}

/**
 * Smart paste - auto-detects content type and returns appropriate data
 */
export async function smartPaste(
  config: CharacterSetConfig
): Promise<
  | { type: "image"; data: ImageData }
  | { type: "code"; data: TextParseResult }
  | { type: "none" }
> {
  // First try to get image
  const imageData = await pasteImageFromClipboard();
  if (imageData) {
    return { type: "image", data: imageData };
  }

  // Then try to parse as code/hex
  const codeData = await pasteCodeFromClipboard(config);
  if (codeData && codeData.characters.length > 0) {
    return { type: "code", data: codeData };
  }

  return { type: "none" };
}

/**
 * Check if clipboard contains an image
 */
export async function clipboardHasImage(): Promise<boolean> {
  try {
    const clipboardItems = await navigator.clipboard.read();
    for (const item of clipboardItems) {
      for (const type of item.types) {
        if (type.startsWith("image/")) {
          return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Check if clipboard contains text that could be parsed as hex/code
 */
export async function clipboardHasCode(config: CharacterSetConfig): Promise<boolean> {
  try {
    const text = await navigator.clipboard.readText();
    if (!text.trim()) {
      return false;
    }

    const options = {
      ...getDefaultTextImportOptions(),
      charWidth: config.width,
      charHeight: config.height,
      padding: config.padding,
      bitDirection: config.bitDirection,
      byteOrder: config.byteOrder,
    };

    const result = parseTextToCharacters(text, options);
    return !result.error && result.characters.length > 0;
  } catch {
    return false;
  }
}

// Helper functions

/**
 * Copy a Blob to clipboard as an image
 */
async function copyBlobToClipboard(blob: Blob): Promise<void> {
  try {
    // Modern Clipboard API
    await navigator.clipboard.write([
      new ClipboardItem({
        [blob.type]: blob,
      }),
    ]);
  } catch {
    // Fallback: Create a temporary canvas and copy
    throw new Error("Clipboard write not supported. Try using the download option instead.");
  }
}

/**
 * Convert a Blob to ImageData
 */
async function blobToImageData(blob: Blob): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not create canvas context"));
        return;
      }

      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      URL.revokeObjectURL(url);
      resolve(imageData);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load image"));
    };

    img.src = url;
  });
}
