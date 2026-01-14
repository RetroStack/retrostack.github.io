/**
 * Go To Offset Modal
 *
 * Modal dialog for jumping to a specific offset in the binary data.
 * Supports hex and decimal input formats.
 *
 * @module app/tools/binary-rom-editor/modals/GoToOffsetModal
 */
"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import {
  Modal,
  ModalHeader,
  ModalContent,
  ModalActions,
} from "@/components/ui/Modal";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";
import { formatOffsetHex, formatOffsetDecimal } from "@/lib/binary-editor/utils/conversion";

/**
 * Props for GoToOffsetModal
 */
export interface GoToOffsetModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** Callback when navigating to offset */
  onGoTo: (offset: number) => void;
  /** Current cursor/selection offset */
  currentOffset?: number;
  /** Total data length */
  dataLength: number;
  /** Default input base (hex or decimal) */
  defaultBase?: "hex" | "decimal";
}

/**
 * Parse offset input string
 * Supports hex (0x prefix or h suffix) and decimal
 */
function parseOffset(input: string, base: "hex" | "decimal"): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Check for explicit hex prefixes/suffixes
  const hasHexPrefix = trimmed.toLowerCase().startsWith("0x");
  const hasHexSuffix = trimmed.toLowerCase().endsWith("h");

  let valueStr = trimmed;
  let useHex = base === "hex";

  // Override base if explicit prefix/suffix
  if (hasHexPrefix) {
    valueStr = trimmed.slice(2);
    useHex = true;
  } else if (hasHexSuffix) {
    valueStr = trimmed.slice(0, -1);
    useHex = true;
  }

  // Parse the number
  const radix = useHex ? 16 : 10;
  const value = parseInt(valueStr, radix);

  if (isNaN(value) || value < 0) {
    return null;
  }

  return value;
}

/**
 * GoToOffsetModal Component
 *
 * Provides a UI for jumping to a specific offset.
 */
export function GoToOffsetModal({
  isOpen,
  onClose,
  onGoTo,
  currentOffset = 0,
  dataLength,
  defaultBase = "hex",
}: GoToOffsetModalProps) {
  // Track modal opens to reset form state
  const [openCount, setOpenCount] = useState(0);
  const wasOpenRef = useRef(false);

  // Detect when modal opens and increment counter to reset form
  // This is an intentional pattern for resetting form state when a modal opens
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Intentional reset on modal open
      setOpenCount((c) => c + 1);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      ariaLabel="Go to offset"
    >
      <GoToOffsetForm
        key={openCount}
        onClose={onClose}
        onGoTo={onGoTo}
        currentOffset={currentOffset}
        dataLength={dataLength}
        defaultBase={defaultBase}
        autoFocus={isOpen}
      />
    </Modal>
  );
}

/**
 * Internal form component that resets when key changes
 */
function GoToOffsetForm({
  onClose,
  onGoTo,
  currentOffset = 0,
  dataLength,
  defaultBase = "hex",
  autoFocus,
}: Omit<GoToOffsetModalProps, "isOpen"> & { autoFocus: boolean }) {
  const [inputValue, setInputValue] = useState("");
  const [inputBase, setInputBase] = useState<"hex" | "decimal">(defaultBase);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input after modal animation
  useEffect(() => {
    if (autoFocus) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);

  // Handle input change
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setInputValue(value);

      // Validate as user types
      if (value.trim()) {
        const parsed = parseOffset(value, inputBase);
        if (parsed === null) {
          setError("Invalid offset format");
        } else if (parsed >= dataLength) {
          setError(`Offset exceeds file size (max: ${inputBase === "hex" ? formatOffsetHex(dataLength - 1) : formatOffsetDecimal(dataLength - 1)})`);
        } else {
          setError(null);
        }
      } else {
        setError(null);
      }
    },
    [inputBase, dataLength]
  );

  // Handle base change
  const handleBaseChange = useCallback((base: "hex" | "decimal") => {
    setInputBase(base);
    setError(null);
  }, []);

  // Handle form submit
  const handleSubmit = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();

      const parsed = parseOffset(inputValue, inputBase);
      if (parsed === null) {
        setError("Invalid offset format");
        return;
      }

      if (parsed >= dataLength) {
        setError(`Offset exceeds file size`);
        return;
      }

      onGoTo(parsed);
      onClose();
    },
    [inputValue, inputBase, dataLength, onGoTo, onClose]
  );

  // Check if input is valid
  const isValid = inputValue.trim() !== "" && error === null;

  // Get placeholder text
  const placeholder = inputBase === "hex" ? "e.g., 0x1000 or 1000h" : "e.g., 4096";

  return (
    <>
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Go to Offset</h2>
      </ModalHeader>

      <form onSubmit={handleSubmit}>
        <ModalContent>
          {/* Base selector */}
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-2">Input Format</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleBaseChange("hex")}
                className={`
                  flex-1 px-3 py-2 text-sm rounded border transition-colors
                  ${
                    inputBase === "hex"
                      ? "bg-retro-cyan/20 border-retro-cyan text-retro-cyan"
                      : "bg-retro-dark border-retro-grid/50 text-gray-400 hover:border-retro-grid hover:text-white"
                  }
                `}
              >
                Hexadecimal
              </button>
              <button
                type="button"
                onClick={() => handleBaseChange("decimal")}
                className={`
                  flex-1 px-3 py-2 text-sm rounded border transition-colors
                  ${
                    inputBase === "decimal"
                      ? "bg-retro-cyan/20 border-retro-cyan text-retro-cyan"
                      : "bg-retro-dark border-retro-grid/50 text-gray-400 hover:border-retro-grid hover:text-white"
                  }
                `}
              >
                Decimal
              </button>
            </div>
          </div>

          {/* Offset input */}
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-2">Offset</label>
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              placeholder={placeholder}
              className={`
                w-full px-3 py-2 bg-retro-dark border rounded text-sm text-white font-mono
                placeholder-gray-500 focus:outline-none transition-colors
                ${
                  error
                    ? "border-red-500/50 focus:border-red-500"
                    : "border-retro-grid/50 focus:border-retro-cyan"
                }
              `}
            />
            {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
          </div>

          {/* Info section */}
          <div className="p-3 bg-retro-dark/50 border border-retro-grid/30 rounded text-sm">
            <div className="flex justify-between text-gray-400">
              <span>Current offset:</span>
              <span className="font-mono text-retro-cyan">
                {inputBase === "hex" ? formatOffsetHex(currentOffset) : formatOffsetDecimal(currentOffset)}
              </span>
            </div>
            <div className="flex justify-between text-gray-400 mt-1">
              <span>File size:</span>
              <span className="font-mono">
                {formatFileSize(dataLength)} ({dataLength.toLocaleString()} bytes)
              </span>
            </div>
            <div className="flex justify-between text-gray-400 mt-1">
              <span>Max offset:</span>
              <span className="font-mono">
                {inputBase === "hex" ? formatOffsetHex(dataLength - 1) : formatOffsetDecimal(dataLength - 1)}
              </span>
            </div>
          </div>
        </ModalContent>

        <ModalActions
          onCancel={onClose}
          onConfirm={handleSubmit}
          cancelLabel="Cancel"
          confirmLabel="Go"
          confirmDisabled={!isValid}
        />
      </form>
    </>
  );
}

export default GoToOffsetModal;
