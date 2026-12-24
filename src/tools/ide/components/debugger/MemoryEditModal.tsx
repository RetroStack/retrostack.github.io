"use client";

import { useState, useCallback, useEffect, useId, useRef } from "react";
import { KEEPS_ENTER } from "@/core/components/Modal";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import { isImeComposing } from "@/core/lib/utils/composition";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";

interface MemoryEditModalProps {
  address: number;
  currentBytes: Uint8Array;
  defaultEndianness: "little" | "big";
  onWrite: (address: number, data: number[]) => void;
  onClose: () => void;
}

type BitWidth = 8 | 16 | 32 | 64;
type Format = "hex" | "dec" | "sdec" | "oct" | "bin" | "ascii";

const ZERO = BigInt(0);
const ONE = BigInt(1);
const EIGHT = BigInt(8);
const FF = BigInt(0xff);

function mask(bits: BitWidth): bigint {
  return (ONE << BigInt(bits)) - ONE;
}

function signBit(bits: BitWidth): bigint {
  return ONE << BigInt(bits - 1);
}

/** Interpret unsigned bigint as signed for the given bit width */
function toSigned(value: bigint, bits: BitWidth): bigint {
  const m = mask(bits);
  const v = value & m;
  const sb = signBit(bits);
  if (v >= sb) {
    return v - (ONE << BigInt(bits));
  }
  return v;
}

/** Convert signed bigint to unsigned representation for the given bit width */
function fromSigned(value: bigint, bits: BitWidth): bigint {
  if (value < ZERO) {
    return (ONE << BigInt(bits)) + value;
  }
  return value & mask(bits);
}

function readValueFromBytes(
  bytes: Uint8Array,
  bits: BitWidth,
  byteOrder: "little" | "big"
): bigint {
  const count = bits / 8;
  let value = ZERO;
  if (byteOrder === "little") {
    for (let i = count - 1; i >= 0; i--) {
      value = (value << EIGHT) | BigInt(bytes[i] ?? 0);
    }
  } else {
    for (let i = 0; i < count; i++) {
      value = (value << EIGHT) | BigInt(bytes[i] ?? 0);
    }
  }
  return value & mask(bits);
}

function valueToBytes(
  value: bigint,
  bits: BitWidth,
  byteOrder: "little" | "big"
): number[] {
  const count = bits / 8;
  const bytes: number[] = [];
  let v = value & mask(bits);
  for (let i = 0; i < count; i++) {
    bytes.push(Number(v & FF));
    v >>= EIGHT;
  }
  if (byteOrder === "big") bytes.reverse();
  return bytes;
}

function formatValue(value: bigint, bits: BitWidth, fmt: Format, byteOrder: "little" | "big"): string {
  const v = value & mask(bits);
  switch (fmt) {
    case "hex":
      return v.toString(16).toUpperCase().padStart(bits / 4, "0");
    case "dec":
      return v.toString(10);
    case "sdec":
      return toSigned(v, bits).toString(10);
    case "oct":
      return v.toString(8);
    case "bin":
      return v.toString(2).padStart(bits, "0");
    case "ascii":
      // In the order the bytes are in memory, which is the order text is read
      // in. It was always low byte first: on a big-endian processor "AB" in
      // memory came out "BA".
      return valueToBytes(v, bits, byteOrder)
        .map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : "."))
        .join("");
  }
}

function parseInput(input: string, fmt: Format, bits: BitWidth, byteOrder: "little" | "big"): bigint | null {
  const s = input.trim();
  if (s === "") return null;
  try {
    switch (fmt) {
      case "hex":
        return BigInt("0x" + s);
      case "dec":
        return BigInt(s);
      case "sdec":
        return BigInt(s);
      case "oct":
        return BigInt("0o" + s);
      case "bin":
        return BigInt("0b" + s);
      case "ascii":
        // The characters are the bytes in memory order; the value is those bytes read in the byte order.
        return readValueFromBytes(Uint8Array.from({ length: bits / 8 }, (_, i) => (i < s.length ? s.charCodeAt(i) & 0xff : 0)), bits, byteOrder);
    }
  } catch {
    return null;
  }
}

const BIT_WIDTHS: BitWidth[] = [8, 16, 32, 64];
const FORMATS: { key: Format; label: string }[] = [
  { key: "hex", label: "Hex" },
  { key: "dec", label: "Unsigned" },
  { key: "sdec", label: "Signed" },
  { key: "oct", label: "Octal" },
  { key: "bin", label: "Binary" },
  { key: "ascii", label: "ASCII" },
];

export default function MemoryEditModal({
  address,
  currentBytes,
  defaultEndianness,
  onWrite,
  onClose,
}: MemoryEditModalProps) {
  const [bits, setBits] = useState<BitWidth>(8);
  const [byteOrder, setByteOrder] = useState<"little" | "big">(defaultEndianness);
  const [value, setValue] = useState<bigint>(() =>
    readValueFromBytes(currentBytes, 8, defaultEndianness)
  );
  const [activeField, setActiveField] = useState<Format | null>(null);
  const [fieldText, setFieldText] = useState<Record<Format, string>>({
    hex: "",
    dec: "",
    sdec: "",
    oct: "",
    bin: "",
    ascii: "",
  });
  const overlayRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // The dialog is for typing a value: the first field takes the focus, and Tab stays inside.
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const panelRef = useFocusTrap<HTMLDivElement>({ isActive: true, initialFocusRef: firstFieldRef });

  const updateFromBytes = useCallback(
    (b: BitWidth, bo: "little" | "big") => {
      const v = readValueFromBytes(currentBytes, b, bo);
      setValue(v);
      setActiveField(null);
    },
    [currentBytes]
  );

  const handleBitsChange = useCallback(
    (b: BitWidth) => {
      setBits(b);
      updateFromBytes(b, byteOrder);
    },
    [byteOrder, updateFromBytes]
  );

  const handleByteOrderChange = useCallback(
    (bo: "little" | "big") => {
      setByteOrder(bo);
      updateFromBytes(bits, bo);
    },
    [bits, updateFromBytes]
  );

  const handleFieldChange = useCallback(
    (fmt: Format, input: string) => {
      setActiveField(fmt);
      setFieldText((prev) => ({ ...prev, [fmt]: input }));
      const parsed = parseInput(input, fmt, bits, byteOrder);
      if (parsed !== null) {
        if (fmt === "sdec") {
          setValue(fromSigned(parsed, bits));
        } else {
          setValue(parsed & mask(bits));
        }
      }
    },
    [bits, byteOrder]
  );

  const handleWrite = useCallback(() => {
    const bytes = valueToBytes(value, bits, byteOrder);
    onWrite(address, bytes);
    onClose();
  }, [value, bits, byteOrder, address, onWrite, onClose]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter" && !e.shiftKey) {
        // Enter writes from a field. On a button it is that button's own key: on Cancel it
        // wrote and then cancelled, and on a width it wrote at the width being left.
        if (e.defaultPrevented || isImeComposing(e)) return;
        if ((e.target as Element | null)?.closest?.(KEEPS_ENTER)) return;
        e.preventDefault();
        handleWrite();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, handleWrite]);

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (overlayRef.current && e.target === overlayRef.current) onClose();
    };
    window.addEventListener("mousedown", handler);
    return () => window.removeEventListener("mousedown", handler);
  }, [onClose]);

  const currentBytesDisplay = Array.from(currentBytes.slice(0, bits / 8))
    .map((b) => hexByte(b))
    .join(" ");

  return (
    <div
      ref={overlayRef}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          background: "var(--surface-secondary)",
          border: "1px solid var(--border-default)",
          borderRadius: 8,
          padding: 24,
          maxWidth: 520,
          width: "90%",
          color: "var(--text-primary)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id={titleId}
          style={{
            margin: "0 0 16px 0",
            fontSize: 16,
            fontWeight: 600,
            color: "var(--text-primary)",
            fontFamily: "monospace",
          }}
        >
          Edit Memory at ${hexWord(address)}
        </h2>

        {/* Width selector */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Width</div>
          <div style={{ display: "flex", gap: 4 }}>
            {BIT_WIDTHS.map((w) => (
              <button
                key={w}
                onClick={() => handleBitsChange(w)}
                style={{
                  padding: "4px 10px",
                  fontSize: 12,
                  borderRadius: 4,
                  border: "1px solid var(--border-strong)",
                  background: bits === w ? "color-mix(in srgb, var(--retro-cyan) 30%, transparent)" : "var(--border-default)",
                  color: bits === w ? "var(--text-primary)" : "var(--text-secondary)",
                  cursor: "pointer",
                }}
              >
                {w}-bit
              </button>
            ))}
          </div>
        </div>

        {/* Byte order selector (shown for multi-byte) */}
        {bits > 8 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>
              Byte order
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              <button
                onClick={() => handleByteOrderChange("little")}
                style={{
                  padding: "4px 10px",
                  fontSize: 12,
                  borderRadius: 4,
                  border: "1px solid var(--border-strong)",
                  background: byteOrder === "little" ? "color-mix(in srgb, var(--retro-cyan) 30%, transparent)" : "var(--border-default)",
                  color: byteOrder === "little" ? "var(--text-primary)" : "var(--text-secondary)",
                  cursor: "pointer",
                }}
              >
                Little-endian (LSB first)
              </button>
              <button
                onClick={() => handleByteOrderChange("big")}
                style={{
                  padding: "4px 10px",
                  fontSize: 12,
                  borderRadius: 4,
                  border: "1px solid var(--border-strong)",
                  background: byteOrder === "big" ? "color-mix(in srgb, var(--retro-cyan) 30%, transparent)" : "var(--border-default)",
                  color: byteOrder === "big" ? "var(--text-primary)" : "var(--text-secondary)",
                  cursor: "pointer",
                }}
              >
                Big-endian (MSB first)
              </button>
            </div>
          </div>
        )}

        {/* Current value display */}
        <div
          style={{
            marginBottom: 12,
            padding: "6px 8px",
            background: "var(--retro-dark)",
            borderRadius: 4,
            fontFamily: "monospace",
            fontSize: 11,
            color: "var(--text-muted)",
          }}
        >
          Raw bytes at ${hexWord(address)}: {currentBytesDisplay}
        </div>

        {/* Format inputs */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
          {FORMATS.map(({ key, label }, index) => (
            <div key={key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <label
                style={{
                  width: 64,
                  fontSize: 12,
                  color: "var(--text-muted)",
                  textAlign: "right",
                }}
              >
                {label}:
              </label>
              <input
                ref={index === 0 ? firstFieldRef : undefined}
                type="text"
                value={
                  activeField === key
                    ? fieldText[key]
                    : formatValue(value, bits, key, byteOrder)
                }
                onChange={(e) => handleFieldChange(key, e.target.value)}
                onFocus={() => {
                  setActiveField(key);
                  setFieldText((prev) => ({
                    ...prev,
                    [key]: formatValue(value, bits, key, byteOrder),
                  }));
                }}
                onBlur={() => setActiveField(null)}
                style={{
                  flex: 1,
                  padding: "4px 8px",
                  fontSize: 12,
                  fontFamily: "monospace",
                  background: "var(--retro-dark)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 4,
                  color: "var(--text-primary)",
                  outline: "none",
                }}
              />
            </div>
          ))}
        </div>

        {/* Buttons */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button
            onClick={onClose}
            style={{
              padding: "6px 16px",
              fontSize: 13,
              borderRadius: 4,
              border: "1px solid var(--border-strong)",
              background: "var(--border-default)",
              color: "var(--text-secondary)",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleWrite}
            style={{
              padding: "6px 16px",
              fontSize: 13,
              borderRadius: 4,
              border: "1px solid var(--retro-cyan)",
              background: "color-mix(in srgb, var(--retro-cyan) 20%, transparent)",
              color: "var(--text-primary)",
              cursor: "pointer",
            }}
          >
            Write
          </button>
        </div>
      </div>
    </div>
  );
}
