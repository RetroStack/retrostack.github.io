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

import { useCallback } from "react";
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
import { useAsyncOperationState } from "@/core/hooks/useAsyncOperationState";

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

  const { loading, error, execute } = useAsyncOperationState({
    onSuccess,
    onError,
    defaultErrorMessage: "Clipboard operation failed",
  });

  const copyCharacter = useCallback(
    async (character: Character, pngOptions?: Partial<PngOptions>) => {
      await execute(
        () => copyCharacterAsPng(character, config, pngOptions),
        { successMessage: "Character copied to clipboard as image" }
      );
    },
    [config, execute],
  );

  const copyCharacters = useCallback(
    async (characters: Character[], pngOptions?: Partial<PngOptions>) => {
      await execute(
        () => copyCharactersAsPng(characters, config, pngOptions),
        {
          successMessage: `${characters.length} character${characters.length !== 1 ? "s" : ""} copied to clipboard`,
        }
      );
    },
    [config, execute],
  );

  const copyAsCHeaderFn = useCallback(
    async (characters: Character[]) => {
      await execute(
        () => copyAsCode(characters, config, "c-header"),
        { successMessage: "Copied as C header code" }
      );
    },
    [config, execute],
  );

  const copyAsAssemblyFn = useCallback(
    async (characters: Character[]) => {
      await execute(
        () => copyAsCode(characters, config, "assembly"),
        { successMessage: "Copied as assembly code" }
      );
    },
    [config, execute],
  );

  const pasteImage = useCallback(async (): Promise<ImageData | null> => {
    const imageData = await execute(
      async () => {
        const data = await pasteImageFromClipboard();
        if (data) {
          onPasteImage?.(data);
        }
        return data;
      },
      { successMessage: "Image pasted from clipboard" }
    );
    return imageData;
  }, [execute, onPasteImage]);

  const pasteCode = useCallback(async (): Promise<TextParseResult | null> => {
    const result = await execute(
      async () => {
        const parseResult = await pasteCodeFromClipboard(config);
        if (parseResult && parseResult.characters.length > 0) {
          onPasteCharacters?.(parseResult.characters);
        }
        return parseResult;
      },
      {
        successMessage: "Characters parsed from clipboard",
      }
    );
    return result;
  }, [config, execute, onPasteCharacters]);

  const paste = useCallback(async () => {
    await execute(
      async () => {
        const result = await smartPaste(config);

        switch (result.type) {
          case "image":
            onPasteImage?.(result.data);
            return { type: "image" as const, message: "Image pasted from clipboard" };
          case "code":
            onPasteCharacters?.(result.data.characters);
            return {
              type: "code" as const,
              message: `Parsed ${result.data.characters.length} character${result.data.characters.length !== 1 ? "s" : ""} from clipboard`,
            };
          case "none":
            return { type: "none" as const, message: "" };
        }
      }
    );
  }, [config, execute, onPasteCharacters, onPasteImage]);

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
