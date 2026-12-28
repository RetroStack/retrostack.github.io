"use client";

import { NumberField } from "@/core/components/NumberField";
import { formatCount } from "@/core/lib/utils/formatting";
import { useState, useCallback, useMemo, useId } from "react";
import { readText } from "@/core/lib/clipboard";
import { Modal, ModalHeader, ModalContent, ModalFooter } from "@/core/components/Modal";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import {
  parseTextToCharacters,
  getParseResultSummary,
  TextImportOptions,
  getDefaultTextImportOptions,
} from "@/tools/character-editor/lib/import/textImport";
import { CharacterSetConfig, Character } from "@/tools/character-editor/lib/types";
import { textInputClasses } from "@/core/components/TextInput";

export interface HexPasteModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Current character set config */
  currentConfig: CharacterSetConfig;
  /** Callback when characters are imported */
  onImport: (characters: Character[]) => void;
}

/**
 * Modal for quickly pasting hex data to import characters
 *
 * Supports multiple formats:
 * - Hex with 0x prefix: 0x00, 0xFF
 * - Hex with $ prefix: $00, $FF
 * - Decimal: 0, 255
 * - Binary with 0b prefix: 0b00000000, 0b11111111
 */
export function HexPasteModal({ isOpen, onClose, currentConfig, onImport }: HexPasteModalProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  // Input state
  const [hexInput, setHexInput] = useState("");

  // Import options (use current config as defaults)
  const [options, setOptions] = useState<TextImportOptions>(() => ({
    ...getDefaultTextImportOptions(),
    charWidth: currentConfig.width,
    charHeight: currentConfig.height,
    padding: currentConfig.padding,
    bitDirection: currentConfig.bitDirection,
    // A set that names no byte order is big-endian, here as everywhere: unnamed, neither button was the chosen one.
    byteOrder: currentConfig.byteOrder ?? "big",
  }));

  // Parse result (computed live as user types)
  const parseResult = useMemo(() => {
    if (!hexInput.trim()) {
      return null;
    }
    return parseTextToCharacters(hexInput, options);
  }, [hexInput, options]);

  // Summary text
  const summary = useMemo(() => {
    if (!parseResult) return "";
    return getParseResultSummary(parseResult);
  }, [parseResult]);

  // Handle import
  const handleImport = useCallback(() => {
    if (parseResult && parseResult.characters.length > 0) {
      onImport(parseResult.characters);
      onClose();
    }
  }, [parseResult, onImport, onClose]);

  // Handle paste from clipboard. A browser may refuse the read; pasting into
  // the box with the keyboard needs no permission, so that is what is offered.
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const handlePasteFromClipboard = useCallback(async () => {
    const read = await readText();
    if (read.ok) {
      setClipboardError(null);
      setHexInput(read.text);
    } else {
      setClipboardError(`${read.message} Click in the box and press Ctrl+V (Cmd+V on a Mac) instead.`);
    }
  }, []);

  const canImport = parseResult && parseResult.characters.length > 0 && !parseResult.error;

  return (
    <Modal ariaLabel="Paste Hex Data" isOpen={isOpen} onClose={onClose} size="lg" maxHeight="80vh">
      <ModalHeader>
        <h2 className="text-lg font-medium text-white">Paste Hex Data</h2>
        <p className="text-xs text-gray-400 mt-1">Paste hex bytes to quickly import characters</p>
      </ModalHeader>

      <ModalContent className="p-4 space-y-4">
        {/* Input area */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor={`${fieldId}-hex-data`} className="text-sm text-gray-300">Hex Data</label>
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              className="text-xs text-retro-cyan hover:text-retro-pink transition-colors"
            >
              Paste from clipboard
            </button>
          </div>
          <textarea
            id={`${fieldId}-hex-data`}
            value={hexInput}
            onChange={(e) => {
              setHexInput(e.target.value);
              setClipboardError(null);
            }}
            placeholder="Paste hex data here...&#10;Supports: 0x00, $FF, 255, 0b00000000"
            className={`w-full h-32 ${textInputClasses} font-mono resize-none`}
            autoFocus
            spellCheck={false}
          />
          {clipboardError && (
            <p role="alert" className="text-xs mt-1 text-red-400">
              {clipboardError}
            </p>
          )}
          {summary && (
            <p className={`text-xs mt-1 ${parseResult?.error ? "text-red-400" : "text-gray-400"}`}>{summary}</p>
          )}
          {(options.charWidth !== currentConfig.width || options.charHeight !== currentConfig.height) && (
            <p className="text-xs mt-1 text-retro-amber-text">
              {`These are read as ${options.charWidth}×${options.charHeight} and the set is ${currentConfig.width}×${currentConfig.height}: each is fitted to the set from its top left, cropped or padded.`}
            </p>
          )}
        </div>

        {/* Configuration options */}
        <div className="grid grid-cols-2 gap-4">
          {/* Character dimensions */}
          <div role="group" aria-labelledby={`${fieldId}-dimensions`}>
            <span id={`${fieldId}-dimensions`} className="block text-xs text-gray-400 mb-1">Dimensions</span>
            <div className="flex items-center gap-2">
              <NumberField
                aria-label="Width"
                min={1}
                max={16}
                value={options.charWidth}
                onCommit={(value) => setOptions((prev) => ({ ...prev, charWidth: value }))}
                className="w-14 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
              />
              <span className="text-gray-400">×</span>
              <NumberField
                aria-label="Height"
                min={1}
                max={16}
                value={options.charHeight}
                onCommit={(value) => setOptions((prev) => ({ ...prev, charHeight: value }))}
                className="w-14 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
              />
            </div>
          </div>

          {/* Bit direction */}
          <div role="group" aria-labelledby={`${fieldId}-bit-direction`}>
            <span id={`${fieldId}-bit-direction`} className="block text-xs text-gray-400 mb-1">Bit Direction</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOptions((prev) => ({ ...prev, bitDirection: "msb" }))}
                aria-pressed={options.bitDirection === "msb"}
                className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                  options.bitDirection === "msb"
                    ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                    : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                }`}
              >
                MSB
              </button>
              <button
                type="button"
                onClick={() => setOptions((prev) => ({ ...prev, bitDirection: "lsb" }))}
                aria-pressed={options.bitDirection === "lsb"}
                className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                  options.bitDirection === "lsb"
                    ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                    : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                }`}
              >
                LSB
              </button>
            </div>
          </div>

          {/* Padding */}
          <div role="group" aria-labelledby={`${fieldId}-padding`}>
            <span id={`${fieldId}-padding`} className="block text-xs text-gray-400 mb-1">Padding</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOptions((prev) => ({ ...prev, padding: "left" }))}
                aria-pressed={options.padding === "left"}
                className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                  options.padding === "left"
                    ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                    : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                }`}
              >
                Left
              </button>
              <button
                type="button"
                onClick={() => setOptions((prev) => ({ ...prev, padding: "right" }))}
                aria-pressed={options.padding === "right"}
                className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                  options.padding === "right"
                    ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                    : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                }`}
              >
                Right
              </button>
            </div>
          </div>

          {/* Byte order (only relevant for width > 8) */}
          {options.charWidth > 8 && (
            <div role="group" aria-labelledby={`${fieldId}-byte-order`}>
              <span id={`${fieldId}-byte-order`} className="block text-xs text-gray-400 mb-1">Byte Order</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, byteOrder: "big" }))}
                  aria-pressed={options.byteOrder === "big"}
                  className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                    options.byteOrder === "big"
                      ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                      : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                  }`}
                >
                  Big
                </button>
                <button
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, byteOrder: "little" }))}
                  aria-pressed={options.byteOrder === "little"}
                  className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                    options.byteOrder === "little"
                      ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                      : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                  }`}
                >
                  Little
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Preview */}
        {parseResult && parseResult.characters.length > 0 && (
          <div>
            <span className="block text-xs text-gray-400 mb-2">
              Preview ({formatCount(parseResult.characters.length, "character")})
            </span>
            <div className="bg-black/50 rounded-lg p-3 overflow-x-auto">
              <CharacterPreview
                characters={parseResult.characters}
                config={parseResult.config}
                maxCharacters={64}
                maxWidth={500}
                maxHeight={200}
                scale={2}
                foregroundColor="#00f5ff"
                backgroundColor="#0a0a1a"
                showCharacterBorders
                characterBorderColor="rgba(42, 42, 94, 0.5)"
              />
            </div>
          </div>
        )}

        {/* Format help */}
        <div className="text-xs text-gray-400 space-y-1">
          <p className="font-medium text-gray-400">Supported formats:</p>
          <ul className="list-disc list-inside space-y-0.5 ml-2">
            <li>
              Hex with 0x prefix: <code className="text-retro-cyan">0x00, 0xFF, 0x3C</code>
            </li>
            <li>
              Hex with $ prefix: <code className="text-retro-cyan">$00, $FF, $3C</code>
            </li>
            <li>
              Decimal: <code className="text-retro-cyan">0, 255, 60</code>
            </li>
            <li>
              Binary: <code className="text-retro-cyan">0b00000000, 0b11111111</code>
            </li>
          </ul>
        </div>
      </ModalContent>

      <ModalFooter className="flex justify-between">
        <button
          onClick={onClose}
          className="px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleImport}
          disabled={!canImport}
          className="px-4 py-2 text-sm bg-retro-cyan/20 border border-retro-cyan rounded text-retro-cyan hover:bg-retro-cyan/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Import{parseResult?.characters.length ? ` (${parseResult.characters.length})` : ""}
        </button>
      </ModalFooter>
    </Modal>
  );
}
