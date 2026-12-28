"use client";

import { BACK_TO_EDITOR } from "@/core/hooks/useEditorReturn";
import { BACK_TO_LIBRARY } from "@/tools/binary-editor/lib/messages";
import { couldNot } from "@/core/lib/storage/storageErrors";
import { useState, useCallback, useEffect, useId, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { useToast } from "@/core/components/toast/useToast";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { BinaryDocument, EndianMode } from "@/tools/binary-editor/lib/types";
import {
  defaultAssemblyOptions,
  defaultCArrayOptions,
  defaultIntelHexOptions,
  defaultSRecordOptions,
  exportDocument,
  exportPreview,
  exportProblem,
  sRecordFormatOf,
  startAddressProblem,
  suggestedFilename,
  withFormatExtension,
  type ExportSettings,
} from "@/tools/binary-editor/lib/export/exportSettings";
import {
  type ExportFormat,
  EXPORT_FORMATS,
  downloadExport,
  type CArrayOptions,
  type CArrayDataType,
  type AssemblyOptions,
  type AssemblySyntax,
  type AssemblyNumberFormat,
  type IntelHexOptions,
  type SRecordOptions,
  type SRecordFormat,
} from "@/tools/binary-editor/lib/export/formats";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { parseOffset } from "@/tools/binary-editor/lib/utils/conversion";
import { FileWithLinesIcon } from "@/core/components/icons/FileIcons";
import { TerminalIcon, MicrochipIcon, CodeIcon } from "@/core/components/icons/TechIcons";
import { ListViewIcon } from "@/core/components/icons/ViewIcons";
import { CopyIcon } from "@/core/components/icons/ActionIcons";
import { ErrorIcon, CheckmarkStrokeIcon, SpinnerIcon } from "@/core/components/icons/StatusIcons";
import { useExportAgentTools } from "@/tools/binary-editor/views/export/useExportAgentTools";
import { NumberField } from "@/core/components/NumberField";
import { TextInput, textInputClasses } from "@/core/components/TextInput";
import { copyText } from "@/core/lib/clipboard";
import { BINARY_EDITOR_PATH, editHref } from "@/tools/binary-editor/lib/library/documentActions";
import { createLogger } from "@/core/lib/log";

const log = createLogger("binary-editor");

// Format icons and colors for visual consistency with ImportHubView
interface FormatDisplay {
  icon: React.ReactNode;
  color: "cyan" | "pink" | "amber" | "violet";
}

const FORMAT_DISPLAY: Record<ExportFormat, FormatDisplay> = {
  binary: {
    icon: <FileWithLinesIcon className="w-5 h-5" />,
    color: "cyan",
  },
  "intel-hex": {
    icon: <TerminalIcon className="w-5 h-5" />,
    color: "pink",
  },
  "s-record": {
    icon: <MicrochipIcon className="w-5 h-5" />,
    color: "amber",
  },
  "c-array": {
    icon: <CodeIcon className="w-5 h-5" />,
    color: "violet",
  },
  assembly: {
    icon: <ListViewIcon className="w-5 h-5" />,
    color: "pink",
  },
};

/** Bytes Per Line looks as the text fields beside it do, and holds a number as the shared number field does. */
const BYTES_PER_LINE_FIELD = `w-full ${textInputClasses}`;

function getFormatColorClasses(color: "cyan" | "pink" | "amber" | "violet", isSelected: boolean) {
  const colors = {
    cyan: isSelected
      ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
      : "border-retro-grid/30 text-retro-cyan/70 hover:border-retro-cyan/50",
    pink: isSelected
      ? "border-retro-pink bg-retro-pink/10 text-retro-pink"
      : "border-retro-grid/30 text-retro-pink/70 hover:border-retro-pink/50",
    amber: isSelected
      ? "border-retro-amber bg-retro-amber/10 text-retro-amber-text"
      : "border-retro-grid/30 text-retro-amber-text/70 hover:border-retro-amber/50",
    violet: isSelected
      ? "border-retro-violet bg-retro-violet/10 text-retro-violet-text"
      : "border-retro-grid/30 text-retro-violet-text/70 hover:border-retro-violet/50",
  };
  return colors[color];
}

/**
 * Export View for Binary ROM Editor
 * Allows exporting binary data in various formats
 */
export function Page() {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { showToast } = useToast();
  const { getById, loadCharacterRom } = useBinaryLibrary();

  // Document state
  const [document, setDocument] = useState<BinaryDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Export format state
  const [format, setFormat] = useState<ExportFormat>("binary");
  const [filename, setFilename] = useState("");

  // Format-specific options
  const [cArrayOptions, setCArrayOptions] = useState<CArrayOptions>(defaultCArrayOptions(""));
  const [assemblyOptions, setAssemblyOptions] = useState<AssemblyOptions>(defaultAssemblyOptions(""));
  const [intelHexOptions, setIntelHexOptions] = useState<IntelHexOptions>(defaultIntelHexOptions());
  const [sRecordOptions, setSRecordOptions] = useState<SRecordOptions>(defaultSRecordOptions());
  const settings = useMemo<ExportSettings>(
    () => ({ format, filename, cArray: cArrayOptions, assembly: assemblyOptions, intelHex: intelHexOptions, sRecord: sRecordOptions }),
    [format, filename, cArrayOptions, assemblyOptions, intelHexOptions, sRecordOptions],
  );

  // Export state
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  // Why these settings build no file: an S-Record format the data runs past the addresses of.
  const problem = useMemo(() => (document ? exportProblem(document.data, settings) : null), [document, settings]);

  /*
   * The Start Address fields keep what is typed. They showed the address the
   * options held and took a change only when parseInt made something of it:
   * "FFZ" became 0xFF, and a field could not be emptied to type another address.
   *
   * What was typed stands for as long as the options hold the address it was
   * typed over; when they change from elsewhere - an agent's call - the field
   * shows the new address.
   */
  const [typedAddresses, setTypedAddresses] = useState<Partial<Record<AddressedFormat, { text: string; over: number }>>>({});
  const addresses: Record<AddressedFormat, number> = {
    assembly: assemblyOptions.startAddress ?? 0,
    "intel-hex": intelHexOptions.startAddress ?? 0,
    "s-record": sRecordOptions.startAddress ?? 0,
  };
  const startAddressField = (which: AddressedFormat): StartAddressFieldProps => {
    const typed = typedAddresses[which];
    const text = typed && typed.over === addresses[which] ? typed.text : addresses[which].toString(16).toUpperCase();
    return {
      text,
      problem: startAddressProblem(text),
      onType: (next) => {
        const startAddress = startAddressProblem(next) === null ? parseOffset(next, "hex") : null;
        setTypedAddresses((all) => ({ ...all, [which]: { text: next, over: startAddress ?? addresses[which] } }));
        if (startAddress === null) return;
        if (which === "assembly") setAssemblyOptions((options) => ({ ...options, startAddress }));
        if (which === "intel-hex") setIntelHexOptions((options) => ({ ...options, startAddress }));
        if (which === "s-record") setSRecordOptions((options) => ({ ...options, startAddress }));
      },
    };
  };
  const addressProblem = isAddressedFormat(format) ? startAddressField(format).problem : null;
  // Nothing is built, shown or copied while either stands.
  const blocked = problem ?? addressProblem;

  // Get document ID from URL
  const id = searchParams.get("id");

  useExportAgentTools({
    id,
    document,
    loading,
    error,
    settings,
    setFormat,
    setFilename,
    setCArrayOptions,
    setAssemblyOptions,
    setIntelHexOptions,
    setSRecordOptions,
    push: router.push,
    toast: (message) => showToast(message, "success"),
  });

  // Load document on mount
  useEffect(() => {
    /*
     * A load that has been superseded must not land. In development React
     * runs this effect twice, so two loads were under way, and each set the
     * file name to the document's bare name when it came back: a format
     * chosen after the first had landed lost its extension to the second.
     * The same went for a document asked for before the address changed.
     */
    let superseded = false;

    async function loadDocument() {
      if (!id) {
        setError("No document ID provided");
        setLoading(false);
        return;
      }

      try {
        // Check if this is a character ROM (IDs start with 'char-')
        let doc: BinaryDocument | null = null;
        // Asked for with `rethrow`, so a store that could not be read is
        // told apart from a document that is not there.
        if (id.startsWith("char-")) {
          const charSetId = id.replace("char-", "");
          doc = await loadCharacterRom(charSetId, { rethrow: true });
        } else {
          doc = await getById(id, { rethrow: true });
        }

        if (superseded) return;
        if (!doc) {
          setError("Document not found");
        } else {
          setDocument(doc);
          // Initialize filename from document name
          const baseName = suggestedFilename(doc.name);
          setFilename(baseName);
          setCArrayOptions(defaultCArrayOptions(baseName));
          setAssemblyOptions(defaultAssemblyOptions(baseName, doc.metadata));
          setIntelHexOptions(defaultIntelHexOptions(doc.metadata));
          setSRecordOptions(defaultSRecordOptions(doc.metadata));
        }
      } catch (e) {
        if (superseded) return;
        log.error(`document "${id}" could not be opened for export:`, e);
        setError(`Could not open this document: ${e instanceof Error && e.message ? e.message : "it could not be read."}`);
      } finally {
        if (!superseded) setLoading(false);
      }
    }

    loadDocument();
    return () => {
      superseded = true;
    };
  }, [id, getById, loadCharacterRom]);

  // Update filename extension when format changes
  useEffect(() => {
    if (filename) {
      setFilename(withFormatExtension(filename, format));
    }
  }, [format]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle export
  const handleExport = useCallback(async () => {
    if (!document) return;

    setExporting(true);
    try {
      const result = exportDocument(document.data, settings);
      downloadExport(result);
      showToast(`Exported ${result.fileName}`, "success");
    } catch (e) {
      log.error("the export failed:", e);
      showToast(couldNot("export", e), "error");
    } finally {
      setExporting(false);
    }
  }, [document, settings, showToast]);

  // Copy to clipboard (for text formats)
  const handleCopyToClipboard = useCallback(async () => {
    if (!document) return;

    try {
      const result = exportDocument(document.data, settings, "clipboard");

      if (result.isText && typeof result.data === "string") {
        const copy = await copyText(result.data);
        if (!copy.ok) {
          showToast(copy.message, "error");
          return;
        }
        setCopied(true);
        showToast("Copied to clipboard", "success");
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (e) {
      log.error("the export could not be copied to the clipboard:", e);
      showToast(couldNot("copy to the clipboard", e), "error");
    }
  }, [document, settings, showToast]);

  // Check if current format produces text output
  const isTextFormat = format !== "binary";

  // Preview data with line numbers
  const previewLines = useMemo((): { lines: string[]; hasMore: boolean; totalLines: number } => {
    if (!document) return { lines: [], hasMore: false, totalLines: 0 };
    if (blocked) return { lines: [blocked], hasMore: false, totalLines: 0 };

    try {
      return exportPreview(exportDocument(document.data, settings, "preview"));
    } catch {
      return { lines: ["Preview not available"], hasMore: false, totalLines: 1 };
    }
  }, [document, settings, blocked]);

  // One shell for the three states: the site's page layout, which starts below the fixed
  // header and carries the sub-page title. The page drew its own, 32px from the top.
  const layout = (content: React.ReactNode, description?: string) => (
    <PageLayout
      title="Export Binary Data"
      titleColor="amber"
      description={description}
      backUrl={id ? editHref(id) : BINARY_EDITOR_PATH}
      backText={id ? BACK_TO_EDITOR : BACK_TO_LIBRARY}
    >
      {content}
    </PageLayout>
  );

  // Loading state
  if (loading) {
    return layout(
      <div className="flex flex-col items-center gap-4 py-16">
        <SpinnerIcon className="animate-spin h-8 w-8 text-retro-cyan" />
        <p className="text-gray-400">Loading document...</p>
      </div>,
    );
  }

  // Error state
  if (error) {
    return layout(
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <ErrorIcon className="w-16 h-16 text-red-400" />
        <h2 className="text-lg font-medium text-red-400">{error}</h2>
        <Link href={BINARY_EDITOR_PATH} className="text-sm text-retro-cyan hover:text-retro-pink transition-colors">
          Return to Library
        </Link>
      </div>,
    );
  }

  return layout(
    <>
      {/* Main content grid. `min-w-0` lets a column be narrower than the preview's lines,
          which do not wrap and scroll inside their own box. */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column: Format selection */}
        <div className="lg:col-span-1 min-w-0">
          <div className="card-retro p-4 space-y-4">
            <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Export Format</h2>

            <div className="space-y-2">
              {EXPORT_FORMATS.map((f) => {
                const display = FORMAT_DISPLAY[f.id];
                const isSelected = format === f.id;
                const colorClasses = getFormatColorClasses(display.color, isSelected);

                return (
                  <button
                    key={f.id}
                    onClick={() => setFormat(f.id)}
                    className={`w-full text-left p-3 rounded border transition-colors ${colorClasses}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={isSelected ? "" : "opacity-60"}>{display.icon}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className={`text-sm font-medium ${isSelected ? "text-white" : "text-gray-300"}`}>
                            {f.name}
                          </span>
                          <span className="text-xs text-gray-400">{f.extensions[0]}</span>
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5 truncate">{f.description}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center column: Options */}
        <div className="lg:col-span-1 min-w-0">
          <div className="card-retro p-4 space-y-4">
            <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Options</h2>

            {/* Filename */}
            <div>
              <label htmlFor={`${fieldId}-file-name`} className="block text-xs text-gray-400 mb-1">File Name</label>
              <TextInput
                id={`${fieldId}-file-name`}
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
              />
            </div>

            {/* Format-specific options */}
            {format === "c-array" && <CArrayOptionsPanel options={cArrayOptions} onChange={setCArrayOptions} />}

            {format === "assembly" && (
              <AssemblyOptionsPanel options={assemblyOptions} onChange={setAssemblyOptions} startAddress={startAddressField("assembly")} />
            )}

            {format === "intel-hex" && (
              <IntelHexOptionsPanel options={intelHexOptions} onChange={setIntelHexOptions} startAddress={startAddressField("intel-hex")} />
            )}

            {format === "s-record" && (
              <SRecordOptionsPanel
                options={sRecordOptions}
                onChange={setSRecordOptions}
                dataLength={document?.data.length ?? 0}
                problem={problem}
                startAddress={startAddressField("s-record")}
              />
            )}

            {/* Export button */}
            <div className="pt-4 border-t border-retro-grid/30">
              <Button variant="cyan" onClick={handleExport} disabled={exporting || !document || blocked !== null} className="w-full">
                {exporting ? "Exporting..." : "Export File"}
              </Button>
            </div>
          </div>
        </div>

        {/* Right column: Preview */}
        <div className="lg:col-span-1 min-w-0">
          <div className="card-retro p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Preview</h2>
              {isTextFormat && (
                <button
                  onClick={handleCopyToClipboard}
                  disabled={blocked !== null}
                  className="flex items-center gap-1.5 px-2 py-1 text-xs text-gray-400 hover:text-retro-cyan transition-colors disabled:opacity-50 disabled:hover:text-gray-400 disabled:cursor-not-allowed"
                  title="Copy to clipboard"
                >
                  {copied ? (
                    <>
                      <CheckmarkStrokeIcon className="w-3.5 h-3.5 text-green-400" />
                      <span className="text-green-400">Copied!</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="bg-black/50 rounded overflow-hidden max-h-[400px] overflow-y-auto">
              <div className="flex">
                {/* Line numbers */}
                <div className="flex-shrink-0 px-2 py-3 bg-black/30 border-r border-retro-grid/20 select-none">
                  {previewLines.lines.map((_, idx) => (
                    <div key={idx} className="font-mono text-xs text-gray-600 text-right pr-1 leading-[1.4]">
                      {idx + 1}
                    </div>
                  ))}
                  {previewLines.hasMore && (
                    <div className="font-mono text-xs text-gray-600 text-right pr-1 leading-[1.4]">...</div>
                  )}
                </div>
                {/* Code content */}
                <div className="flex-1 px-3 py-3 overflow-x-auto">
                  {previewLines.lines.map((line, idx) => (
                    <div key={idx} className="font-mono text-xs text-retro-cyan whitespace-pre leading-[1.4]">
                      {line || " "}
                    </div>
                  ))}
                  {previewLines.hasMore && (
                    <div className="font-mono text-xs text-gray-400 leading-[1.4]">
                      ... {previewLines.totalLines - 30} more lines
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-gray-400">
              <div>
                <p>File size: {formatFileSize(document?.data.length || 0)}</p>
                <p>Format: {EXPORT_FORMATS.find((f) => f.id === format)?.name}</p>
              </div>
              {previewLines.totalLines > 0 && <p className="text-gray-600">{previewLines.totalLines} lines</p>}
            </div>
          </div>
        </div>
      </div>
    </>,
    `Export "${document?.name}" (${formatFileSize(document?.data.length || 0)}) in your preferred format`,
  );
}

// =============================================================================
// Options Panels
// =============================================================================

/** The formats whose options hold a start address. */
type AddressedFormat = "assembly" | "intel-hex" | "s-record";
const isAddressedFormat = (format: ExportFormat): format is AddressedFormat => format === "assembly" || format === "intel-hex" || format === "s-record";

interface StartAddressFieldProps {
  /** What the field shows: what was typed, or the address the options hold. */
  text: string;
  /** What is wrong with it, when it is not an address. */
  problem: string | null;
  onType: (text: string) => void;
}

/** A start address in hex. It keeps what is typed and says what is wrong with it. */
function StartAddressField({ text, problem, onType }: StartAddressFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-xs text-gray-400 mb-1">
        Start Address (Hex)
      </label>
      <input
        id={id}
        type="text"
        value={text}
        onChange={(e) => onType(e.target.value)}
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : undefined}
        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
      />
      {problem && (
        <p id={`${id}-problem`} role="alert" className="mt-1 text-xs text-red-400">
          {problem}
        </p>
      )}
    </div>
  );
}

interface CArrayOptionsPanelProps {
  options: CArrayOptions;
  onChange: (options: CArrayOptions) => void;
}

function CArrayOptionsPanel({ options, onChange }: CArrayOptionsPanelProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const dataTypeOptions = [
    { value: "uint8_t", label: "uint8_t" },
    { value: "unsigned char", label: "unsigned char" },
    { value: "char", label: "char" },
    { value: "uint16_t", label: "uint16_t" },
    { value: "uint32_t", label: "uint32_t" },
  ];

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`${fieldId}-array-name`} className="block text-xs text-gray-400 mb-1">Array Name</label>
        <TextInput
          id={`${fieldId}-array-name`}
          type="text"
          value={options.arrayName || ""}
          onChange={(e) => onChange({ ...options, arrayName: e.target.value })}
        />
      </div>

      {/* A list's button is named by what is chosen, so its heading names the two as a group. */}
      <div role="group" aria-labelledby={`${fieldId}-data-type`}>
        <span id={`${fieldId}-data-type`} className="block text-xs text-gray-400 mb-1">Data Type</span>
        <SingleSelectDropdown
          options={dataTypeOptions}
          value={options.dataType || "uint8_t"}
          onChange={(value) => onChange({ ...options, dataType: value as CArrayDataType })}
          placeholder="Select type"
        />
      </div>

      {(options.dataType === "uint16_t" || options.dataType === "uint32_t") && (
        <div role="group" aria-labelledby={`${fieldId}-element-byte-order`}>
          <span id={`${fieldId}-element-byte-order`} className="block text-xs text-gray-400 mb-1">Element Byte Order</span>
          <SingleSelectDropdown
            options={[
              { value: "little", label: "Little-endian (low byte first)" },
              { value: "big", label: "Big-endian (high byte first)" },
            ]}
            value={options.endian || "little"}
            onChange={(value) => onChange({ ...options, endian: value as EndianMode })}
            placeholder="Select byte order"
          />
        </div>
      )}

      <div>
        <label htmlFor={`${fieldId}-bytes-per-line`} className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <NumberField
          id={`${fieldId}-bytes-per-line`}
          className={BYTES_PER_LINE_FIELD}
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onCommit={(value) => onChange({ ...options, bytesPerLine: value })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Uppercase Hex</span>
        <ToggleSwitch
          checked={options.uppercase !== false}
          onChange={(checked) => onChange({ ...options, uppercase: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Include Size Constant</span>
        <ToggleSwitch
          checked={options.includeSize !== false}
          onChange={(checked) => onChange({ ...options, includeSize: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Use #pragma once</span>
        <ToggleSwitch
          checked={options.usePragmaOnce === true}
          onChange={(checked) => onChange({ ...options, usePragmaOnce: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Add const qualifier</span>
        <ToggleSwitch
          checked={options.addConst !== false}
          onChange={(checked) => onChange({ ...options, addConst: checked })}
        />
      </div>
    </div>
  );
}

interface AssemblyOptionsPanelProps {
  options: AssemblyOptions;
  onChange: (options: AssemblyOptions) => void;
  startAddress: StartAddressFieldProps;
}

function AssemblyOptionsPanel({ options, onChange, startAddress }: AssemblyOptionsPanelProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const syntaxOptions = [
    { value: "generic", label: "Generic (.byte)" },
    { value: "intel", label: "Intel (db)" },
    { value: "motorola", label: "Motorola (dc.b)" },
    { value: "6502", label: "6502 (.byte)" },
    { value: "z80", label: "Z80 (db)" },
  ];

  const numberFormatOptions = [
    { value: "hex", label: "Hexadecimal" },
    { value: "decimal", label: "Decimal" },
    { value: "binary", label: "Binary" },
  ];

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`${fieldId}-label-name`} className="block text-xs text-gray-400 mb-1">Label Name</label>
        <TextInput
          id={`${fieldId}-label-name`}
          type="text"
          value={options.label || ""}
          onChange={(e) => onChange({ ...options, label: e.target.value })}
        />
      </div>

      <div role="group" aria-labelledby={`${fieldId}-assembly-syntax`}>
        <span id={`${fieldId}-assembly-syntax`} className="block text-xs text-gray-400 mb-1">Assembly Syntax</span>
        <SingleSelectDropdown
          options={syntaxOptions}
          value={options.syntax || "generic"}
          onChange={(value) => onChange({ ...options, syntax: value as AssemblySyntax })}
          placeholder="Select syntax"
        />
      </div>

      <div role="group" aria-labelledby={`${fieldId}-number-format`}>
        <span id={`${fieldId}-number-format`} className="block text-xs text-gray-400 mb-1">Number Format</span>
        <SingleSelectDropdown
          options={numberFormatOptions}
          value={options.numberFormat || "hex"}
          onChange={(value) => onChange({ ...options, numberFormat: value as AssemblyNumberFormat })}
          placeholder="Select format"
        />
      </div>

      <div>
        <label htmlFor={`${fieldId}-bytes-per-line`} className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <NumberField
          id={`${fieldId}-bytes-per-line`}
          className={BYTES_PER_LINE_FIELD}
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onCommit={(value) => onChange({ ...options, bytesPerLine: value })}
        />
      </div>

      <StartAddressField {...startAddress} />

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Uppercase Hex</span>
        <ToggleSwitch
          checked={options.uppercase !== false}
          onChange={(checked) => onChange({ ...options, uppercase: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Include Size Label</span>
        <ToggleSwitch
          checked={options.includeSize !== false}
          onChange={(checked) => onChange({ ...options, includeSize: checked })}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Include Address Comments</span>
        <ToggleSwitch
          checked={options.includeComments !== false}
          onChange={(checked) => onChange({ ...options, includeComments: checked })}
        />
      </div>
    </div>
  );
}

interface IntelHexOptionsPanelProps {
  options: IntelHexOptions;
  onChange: (options: IntelHexOptions) => void;
  startAddress: StartAddressFieldProps;
}

function IntelHexOptionsPanel({ options, onChange, startAddress }: IntelHexOptionsPanelProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  return (
    <div className="space-y-3">
      <StartAddressField {...startAddress} />

      <div>
        <label htmlFor={`${fieldId}-bytes-per-line`} className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <NumberField
          id={`${fieldId}-bytes-per-line`}
          className={BYTES_PER_LINE_FIELD}
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onCommit={(value) => onChange({ ...options, bytesPerLine: value })}
        />
      </div>

      <p className="text-xs text-gray-400 mt-2">
        Intel HEX is a text format for representing binary data. It&apos;s commonly used for programming EPROMs and
        microcontrollers.
      </p>
    </div>
  );
}

interface SRecordOptionsPanelProps {
  options: SRecordOptions;
  onChange: (options: SRecordOptions) => void;
  /** How many bytes are exported: until a format is chosen, the one shown is the smallest that holds them. */
  dataLength: number;
  /** Why the chosen format cannot hold the data, when it cannot. */
  problem: string | null;
  startAddress: StartAddressFieldProps;
}

function SRecordOptionsPanel({ options, onChange, dataLength, problem, startAddress }: SRecordOptionsPanelProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const formatOptions = [
    { value: "S19", label: "S19 (16-bit address)" },
    { value: "S28", label: "S28 (24-bit address)" },
    { value: "S37", label: "S37 (32-bit address)" },
  ];

  return (
    <div className="space-y-3">
      <div role="group" aria-labelledby={`${fieldId}-s-record-format`}>
        <span id={`${fieldId}-s-record-format`} className="block text-xs text-gray-400 mb-1">S-Record Format</span>
        <SingleSelectDropdown
          options={formatOptions}
          value={sRecordFormatOf(options, dataLength)}
          onChange={(value) => onChange({ ...options, format: value as SRecordFormat })}
          placeholder="Select format"
        />
        {problem && (
          <p role="alert" className="mt-1 text-xs text-red-400">
            {problem}
          </p>
        )}
      </div>

      <StartAddressField {...startAddress} />

      <div>
        <label htmlFor={`${fieldId}-bytes-per-line`} className="block text-xs text-gray-400 mb-1">Bytes Per Line</label>
        <NumberField
          id={`${fieldId}-bytes-per-line`}
          className={BYTES_PER_LINE_FIELD}
          min={1}
          max={32}
          value={options.bytesPerLine || 16}
          onCommit={(value) => onChange({ ...options, bytesPerLine: value })}
        />
      </div>

      <p className="text-xs text-gray-400 mt-2">
        Motorola S-Record is a file format for storing binary data. Choose the format based on your target address
        space.
      </p>
    </div>
  );
}
