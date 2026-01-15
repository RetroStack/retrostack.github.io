/**
 * Binary Editor - Export Modal
 *
 * Modal for exporting binary data in various formats.
 * Features:
 * - Format selection
 * - Format-specific options
 * - File name customization
 * - Preview of output format
 *
 * @module components/binary-editor/modals/ExportModal
 */
"use client";

import { useState, useCallback, useMemo } from "react";
import {
  Modal,
  ModalHeader,
  ModalContent,
  ModalFooter,
} from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import {
  type ExportFormat,
  type ExportOptions,
  EXPORT_FORMATS,
  exportBinary,
  downloadExport,
} from "@/lib/binary-editor/export/formats";
import type { SRecordFormat } from "@/lib/binary-editor/export/sRecord";
import type { AssemblySyntax } from "@/lib/binary-editor/export/assembly";
import type { CArrayDataType } from "@/lib/binary-editor/export/cArray";

export interface ExportModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** Binary data to export */
  data: Uint8Array;
  /** Default file name (without extension) */
  defaultFileName?: string;
}

// Format options for dropdown
const FORMAT_OPTIONS = EXPORT_FORMATS.map((f) => ({
  value: f.id,
  label: f.name,
}));

// S-Record format options
const SREC_FORMAT_OPTIONS: { value: SRecordFormat; label: string }[] = [
  { value: "S19", label: "S19 (16-bit address)" },
  { value: "S28", label: "S28 (24-bit address)" },
  { value: "S37", label: "S37 (32-bit address)" },
];

// Assembly syntax options
const ASM_SYNTAX_OPTIONS: { value: AssemblySyntax; label: string }[] = [
  { value: "generic", label: "Generic (.byte)" },
  { value: "intel", label: "Intel (db)" },
  { value: "motorola", label: "Motorola (dc.b)" },
  { value: "6502", label: "6502 (.byte)" },
  { value: "z80", label: "Z80 (defb)" },
];

// C array data type options
const C_TYPE_OPTIONS: { value: CArrayDataType; label: string }[] = [
  { value: "uint8_t", label: "uint8_t" },
  { value: "unsigned char", label: "unsigned char" },
  { value: "char", label: "char" },
];

/**
 * Export modal for downloading in various formats
 */
export function ExportModal({
  isOpen,
  onClose,
  data,
  defaultFileName = "export",
}: ExportModalProps) {
  // State
  const [format, setFormat] = useState<ExportFormat>("binary");
  const [fileName, setFileName] = useState(defaultFileName);

  // Format-specific options
  const [startAddress, setStartAddress] = useState("0");
  const [bytesPerLine, setBytesPerLine] = useState("16");

  // S-Record options
  const [srecFormat, setSrecFormat] = useState<SRecordFormat>("S19");

  // Assembly options
  const [asmSyntax, setAsmSyntax] = useState<AssemblySyntax>("generic");

  // C array options
  const [cArrayName, setCArrayName] = useState("data");
  const [cDataType, setCDataType] = useState<CArrayDataType>("uint8_t");
  const [cIncludeSize, setCIncludeSize] = useState(true);

  // Get the selected format info
  const formatInfo = useMemo(
    () => EXPORT_FORMATS.find((f) => f.id === format)!,
    [format]
  );

  // Build export options
  const exportOptions: ExportOptions = useMemo(() => {
    const baseOptions: ExportOptions = {
      format,
      fileName,
    };

    const parsedStartAddress = parseInt(startAddress, 16) || 0;
    const parsedBytesPerLine = parseInt(bytesPerLine, 10) || 16;

    switch (format) {
      case "intel-hex":
        return {
          ...baseOptions,
          intelHex: {
            startAddress: parsedStartAddress,
            bytesPerLine: parsedBytesPerLine,
          },
        };

      case "s-record":
        return {
          ...baseOptions,
          sRecord: {
            format: srecFormat,
            startAddress: parsedStartAddress,
            bytesPerLine: parsedBytesPerLine,
          },
        };

      case "c-array":
        return {
          ...baseOptions,
          cArray: {
            arrayName: cArrayName || "data",
            dataType: cDataType,
            bytesPerLine: parsedBytesPerLine,
            includeSize: cIncludeSize,
          },
        };

      case "assembly":
        return {
          ...baseOptions,
          assembly: {
            label: cArrayName || "data",
            syntax: asmSyntax,
            startAddress: parsedStartAddress,
            bytesPerLine: parsedBytesPerLine,
          },
        };

      default:
        return baseOptions;
    }
  }, [
    format,
    fileName,
    startAddress,
    bytesPerLine,
    srecFormat,
    asmSyntax,
    cArrayName,
    cDataType,
    cIncludeSize,
  ]);

  // Handle export
  const handleExport = useCallback(() => {
    try {
      const result = exportBinary(data, exportOptions);
      downloadExport(result);
      onClose();
    } catch (e) {
      console.error("Export failed:", e);
    }
  }, [data, exportOptions, onClose]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" ariaLabel="Export">
      <ModalHeader onClose={onClose} showCloseButton>
        <div className="flex items-center gap-3">
          <svg
            className="w-6 h-6 text-retro-cyan"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <div>
            <h2 className="text-lg font-semibold text-white">Export</h2>
            <p className="text-xs text-gray-400">{data.length} bytes</p>
          </div>
        </div>
      </ModalHeader>

      <ModalContent>
        <div className="space-y-4">
          {/* Format selection */}
          <div>
            <label className="block text-sm text-gray-400 mb-1">Format</label>
            <SingleSelectDropdown
              options={FORMAT_OPTIONS}
              value={format}
              onChange={(v) => setFormat(v as ExportFormat)}
              className="w-full"
            />
            <p className="text-xs text-gray-500 mt-1">{formatInfo.description}</p>
          </div>

          {/* File name */}
          <div>
            <label className="block text-sm text-gray-400 mb-1">File Name</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className="flex-1 bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
              />
              <span className="text-sm text-gray-400">{formatInfo.extensions[0]}</span>
            </div>
          </div>

          {/* Format-specific options */}
          {(format === "intel-hex" || format === "s-record" || format === "assembly") && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Start Address (hex)
              </label>
              <input
                type="text"
                value={startAddress}
                onChange={(e) => setStartAddress(e.target.value)}
                placeholder="0000"
                className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan font-mono"
              />
            </div>
          )}

          {format === "s-record" && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">Record Format</label>
              <SingleSelectDropdown
                options={SREC_FORMAT_OPTIONS}
                value={srecFormat}
                onChange={(v) => setSrecFormat(v as SRecordFormat)}
                className="w-full"
              />
            </div>
          )}

          {format === "assembly" && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">Assembler Syntax</label>
              <SingleSelectDropdown
                options={ASM_SYNTAX_OPTIONS}
                value={asmSyntax}
                onChange={(v) => setAsmSyntax(v as AssemblySyntax)}
                className="w-full"
              />
            </div>
          )}

          {(format === "c-array" || format === "assembly") && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                {format === "c-array" ? "Array Name" : "Label Name"}
              </label>
              <input
                type="text"
                value={cArrayName}
                onChange={(e) => setCArrayName(e.target.value)}
                placeholder="data"
                className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan font-mono"
              />
            </div>
          )}

          {format === "c-array" && (
            <>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Data Type</label>
                <SingleSelectDropdown
                  options={C_TYPE_OPTIONS}
                  value={cDataType}
                  onChange={(v) => setCDataType(v as CArrayDataType)}
                  className="w-full"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="includeSize"
                  checked={cIncludeSize}
                  onChange={(e) => setCIncludeSize(e.target.checked)}
                  className="w-4 h-4 accent-retro-cyan"
                />
                <label htmlFor="includeSize" className="text-sm text-gray-300">
                  Include size constant
                </label>
              </div>
            </>
          )}

          {format !== "binary" && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">Bytes per Line</label>
              <input
                type="number"
                value={bytesPerLine}
                onChange={(e) => setBytesPerLine(e.target.value)}
                min={1}
                max={32}
                className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
              />
            </div>
          )}
        </div>
      </ModalContent>

      <ModalFooter>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="cyan" onClick={handleExport}>
            Export
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
}
