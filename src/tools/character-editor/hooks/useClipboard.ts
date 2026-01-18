/**
 * Clipboard Hook for Character Editor
 *
 * Provides React hook interface for clipboard operations:
 * - Copy characters as PNG or code
 * - Paste from clipboard (image or code)
 * - Smart paste with auto-detection
 *
 * @module hooks/character-editor/useClipboard
 */
"use client";

import { useCallback, useState } from "react";
import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import {
  copyCharacterAsPng,
  copyCharactersAsPng,
  copyAsCode,
  pasteImageFromClipboard,
  pasteCodeFromClipboard,
  smartPaste,
} from "@/tools/character-editor/lib/clipboard";
import type { PngOptions } from "@/tools/character-editor/lib/exports";
import { TextParseResult } from "@/tools/character-editor/lib/import/textImport";

export interface UseClipboardOptions {
  config: CharacterSetConfig;
  onPasteImage?: (imageData: ImageData) => void;
  onPasteCharacters?: (characters: Character[]) => void;
  onError?: (error: string) => void;
  onSuccess?: (message: string) => void;
}

export interface UseClipboardReturn {
  /** Whether a clipboard operation is in progress */
  loading: boolean;
  /** Last error message */
  error: string | null;
  /** Copy a single character as PNG */
  copyCharacter: (character: Character, options?: Partial<PngOptions>) => Promise<void>;
  /** Copy multiple characters as PNG grid */
  copyCharacters: (characters: Character[], options?: Partial<PngOptions>) => Promise<void>;
  /** Copy characters as C header code */
  copyAsCHeader: (characters: Character[]) => Promise<void>;
  /** Copy characters as Assembly code */
  copyAsAssembly: (characters: Character[]) => Promise<void>;
  /** Paste image from clipboard */
  pasteImage: () => Promise<ImageData | null>;
  /** Paste code/hex from clipboard */
  pasteCode: () => Promise<TextParseResult | null>;
  /** Smart paste - auto-detects content type */
  paste: () => Promise<void>;
}

/**
 * Hook for clipboard operations in the character editor
 */
export function useClipboard(options: UseClipboardOptions): UseClipboardReturn {
  const { config, onPasteImage, onPasteCharacters, onError, onSuccess } = options;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleError = useCallback(
    (err: unknown) => {
      const message = err instanceof Error ? err.message : "Clipboard operation failed";
      setError(message);
      onError?.(message);
    },
    [onError],
  );

  const handleSuccess = useCallback(
    (message: string) => {
      setError(null);
      onSuccess?.(message);
    },
    [onSuccess],
  );

  const copyCharacter = useCallback(
    async (character: Character, pngOptions?: Partial<PngOptions>) => {
      setLoading(true);
      setError(null);
      try {
        await copyCharacterAsPng(character, config, pngOptions);
        handleSuccess("Character copied to clipboard as image");
      } catch (err) {
        handleError(err);
      } finally {
        setLoading(false);
      }
    },
    [config, handleError, handleSuccess],
  );

  const copyCharacters = useCallback(
    async (characters: Character[], pngOptions?: Partial<PngOptions>) => {
      setLoading(true);
      setError(null);
      try {
        await copyCharactersAsPng(characters, config, pngOptions);
        handleSuccess(`${characters.length} character${characters.length !== 1 ? "s" : ""} copied to clipboard`);
      } catch (err) {
        handleError(err);
      } finally {
        setLoading(false);
      }
    },
    [config, handleError, handleSuccess],
  );

  const copyAsCHeaderFn = useCallback(
    async (characters: Character[]) => {
      setLoading(true);
      setError(null);
      try {
        await copyAsCode(characters, config, "c-header");
        handleSuccess("Copied as C header code");
      } catch (err) {
        handleError(err);
      } finally {
        setLoading(false);
      }
    },
    [config, handleError, handleSuccess],
  );

  const copyAsAssemblyFn = useCallback(
    async (characters: Character[]) => {
      setLoading(true);
      setError(null);
      try {
        await copyAsCode(characters, config, "assembly");
        handleSuccess("Copied as assembly code");
      } catch (err) {
        handleError(err);
      } finally {
        setLoading(false);
      }
    },
    [config, handleError, handleSuccess],
  );

  const pasteImage = useCallback(async (): Promise<ImageData | null> => {
    setLoading(true);
    setError(null);
    try {
      const imageData = await pasteImageFromClipboard();
      if (imageData) {
        onPasteImage?.(imageData);
        handleSuccess("Image pasted from clipboard");
      }
      return imageData;
    } catch (err) {
      handleError(err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [handleError, handleSuccess, onPasteImage]);

  const pasteCode = useCallback(async (): Promise<TextParseResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await pasteCodeFromClipboard(config);
      if (result && result.characters.length > 0) {
        onPasteCharacters?.(result.characters);
        handleSuccess(
          `Parsed ${result.characters.length} character${result.characters.length !== 1 ? "s" : ""} from clipboard`,
        );
      }
      return result;
    } catch (err) {
      handleError(err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [config, handleError, handleSuccess, onPasteCharacters]);

  const paste = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await smartPaste(config);

      switch (result.type) {
        case "image":
          onPasteImage?.(result.data);
          handleSuccess("Image pasted from clipboard");
          break;
        case "code":
          onPasteCharacters?.(result.data.characters);
          handleSuccess(
            `Parsed ${result.data.characters.length} character${result.data.characters.length !== 1 ? "s" : ""} from clipboard`,
          );
          break;
        case "none":
          // Don't set error for empty clipboard, just do nothing
          break;
      }
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  }, [config, handleError, handleSuccess, onPasteCharacters, onPasteImage]);

  return {
    loading,
    error,
    copyCharacter,
    copyCharacters,
    copyAsCHeader: copyAsCHeaderFn,
    copyAsAssembly: copyAsAssemblyFn,
    pasteImage,
    pasteCode,
    paste,
  };
}
