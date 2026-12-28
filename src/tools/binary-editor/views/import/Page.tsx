/**
 * Binary Editor - Import Hub View
 *
 * Selection page for choosing import format.
 * Supports file upload with format auto-detection or manual selection.
 * Integrates with library navigation for seamless return flow.
 *
 * @module app/tools/binary-rom-editor/import/ImportHubView
 */
"use client";

import { useState, useCallback, useId } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { useToast } from "@/core/components/toast/useToast";
import { useToolEditorReturn } from "@/core/hooks/useToolContext";
import {
  type ImportFormat,
  IMPORT_FORMATS,
  getFormatInfo,
  importFile,
  describeImportError,
  type ImportErrorInfo,
  type ImportResult,
} from "@/tools/binary-editor/lib/import/formats";
import { saveFailureMessage, BINARY_EDITOR_PATH, editHref } from "@/tools/binary-editor/lib/library/documentActions";
import { formatOffsetHex } from "@/tools/binary-editor/lib/utils/conversion";
import { importedDocument, importedName } from "@/tools/binary-editor/lib/library/newDocuments";
import { indexedDBDocumentStorage } from "@/tools/binary-editor/lib/storage/documents";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { fileTooLargeMessage, formatFileSize } from "@/core/lib/utils/formatting";
import { LightbulbIcon } from "@/core/components/icons/ActionIcons";
import { FileWithLinesIcon, UploadIcon } from "@/core/components/icons/FileIcons";
import { TerminalIcon, MicrochipIcon, CodeIcon } from "@/core/components/icons/TechIcons";
import { GridViewIcon, ListViewIcon } from "@/core/components/icons/ViewIcons";
import { CheckmarkStrokeIcon, CircleCheckIcon } from "@/core/components/icons/StatusIcons";
import { useImportAgentTools } from "@/tools/binary-editor/views/import/useImportAgentTools";
import { TextInput } from "@/core/components/TextInput";
import { FileDropZone } from "@/core/components/FileDropZone";

/** How each format's card looks. Its name and description are the format's own, from `IMPORT_FORMATS`. */
const FORMAT_LOOK: Record<ImportFormat, { icon: React.ReactNode; color: "cyan" | "pink" | "amber" | "violet" }> = {
  auto: { icon: <LightbulbIcon className="w-8 h-8" />, color: "cyan" },
  binary: { icon: <FileWithLinesIcon className="w-8 h-8" />, color: "cyan" },
  "intel-hex": { icon: <TerminalIcon className="w-8 h-8" />, color: "pink" },
  "s-record": { icon: <MicrochipIcon className="w-8 h-8" />, color: "amber" },
  "c-array": { icon: <CodeIcon className="w-8 h-8" />, color: "violet" },
  assembly: { icon: <ListViewIcon className="w-8 h-8" />, color: "amber" },
  "hex-dump": { icon: <GridViewIcon className="w-8 h-8" />, color: "pink" },
};

const colorClasses = {
  cyan: {
    border: "border-retro-cyan/50",
    borderHover: "hover:border-retro-cyan",
    bg: "hover:bg-retro-cyan/5",
    icon: "text-retro-cyan",
    iconBg: "bg-retro-cyan/20",
    selected: "border-retro-cyan bg-retro-cyan/10",
  },
  pink: {
    border: "border-retro-pink/50",
    borderHover: "hover:border-retro-pink",
    bg: "hover:bg-retro-pink/5",
    icon: "text-retro-pink",
    iconBg: "bg-retro-pink/20",
    selected: "border-retro-pink bg-retro-pink/10",
  },
  amber: {
    border: "border-retro-amber/50",
    borderHover: "hover:border-retro-amber",
    bg: "hover:bg-retro-amber/5",
    icon: "text-retro-amber",
    iconBg: "bg-retro-amber/20",
    selected: "border-retro-amber bg-retro-amber/10",
  },
  violet: {
    border: "border-retro-violet/50",
    borderHover: "hover:border-retro-violet",
    bg: "hover:bg-retro-violet/5",
    icon: "text-retro-violet",
    iconBg: "bg-retro-violet/20",
    selected: "border-retro-violet bg-retro-violet/10",
  },
};

/**
 * Import Hub - Selection page for choosing import format
 */
export function Page() {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const router = useRouter();
  const { showToast } = useToast();
  const { backUrl, backLabel } = useToolEditorReturn();

  const [selectedFormat, setSelectedFormat] = useState<ImportFormat>("auto");
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<ImportErrorInfo | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [editableName, setEditableName] = useState<string>("");
  const [importSuccess, setImportSuccess] = useState(false);
  /** The id the imported document was saved under: where Open in Editor goes. */
  const [importedId, setImportedId] = useState<string | null>(null);

  useImportAgentTools({
    save: (doc) => indexedDBDocumentStorage.saveDocument(doc),
    showImported: (result, name, id) => {
      setError(null);
      setImportResult(result);
      setEditableName(name);
      setImportedId(id);
      setImportSuccess(true);
    },
    push: router.push,
    toast: (message) => showToast(message, "success"),
  });

  // Handle file selection
  const handleFileSelect = useCallback(
    async (files: FileList) => {
      const file = files[0]!;

      // The same cap the landing page and the compare view enforce. This route
      // had none, so a 20MB file imported here and opened, while the identical
      // file was refused at the other two entry points.
      if (file.size > MAX_FILE_SIZE) {
        setError({ message: fileTooLargeMessage(MAX_FILE_SIZE) });
        return;
      }

      setIsImporting(true);
      setError(null);
      setImportResult(null);
      setImportSuccess(false);

      try {
        const result = await importFile(file, selectedFormat);
        setImportResult(result);
        setEditableName(importedName(result));
      } catch (e) {
        setError(describeImportError(e));
      } finally {
        setIsImporting(false);
      }
    },
    [selectedFormat],
  );

  // Handle import confirmation
  const handleImport = useCallback(async () => {
    if (!importResult) return;

    setIsImporting(true);
    setError(null);

    try {
      const doc = importedDocument(importResult, editableName);
      await indexedDBDocumentStorage.saveDocument(doc);
      showToast(`Imported "${doc.name}" (${formatFileSize(importResult.data.length)})`, "success");
      setImportedId(doc.id);
      setImportSuccess(true);
      setIsImporting(false);
    } catch (e) {
      setError({ message: saveFailureMessage(e) });
      setIsImporting(false);
    }
  }, [importResult, editableName, showToast]);

  // Handle cancel/reset
  const handleReset = useCallback(() => {
    setImportResult(null);
    setError(null);
    setEditableName("");
    setImportSuccess(false);
    setImportedId(null);
  }, []);

  const uploadPrompt = isImporting ? "Processing..." : "Click to upload a file";
  const formatHint =
    selectedFormat === "auto"
      ? "Format will be detected automatically"
      : `Expected format: ${getFormatInfo(selectedFormat)?.name}`;

  // Get accept attribute for file input based on format
  const getAcceptAttribute = useCallback(() => {
    if (selectedFormat === "auto") {
      return undefined;
    }
    return getFormatInfo(selectedFormat)?.extensions.join(",");
  }, [selectedFormat]);

  return (
    <PageLayout
      title="Import Binary"
      titleColor="amber"
      description="Import binary data from various file formats"
      backUrl={backUrl}
      backText={backLabel}
    >
      {/* Import result view */}
      {importResult && (
        <div className="max-w-2xl mx-auto mb-8">
          <div className="card-retro p-6">
            {importSuccess ? (
              /* Success state */
              <>
                <div className="text-center py-4">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/20 flex items-center justify-center">
                    <CheckmarkStrokeIcon className="w-8 h-8 text-green-400" />
                  </div>
                  <h2 className="text-lg font-medium text-white mb-2">Import Successful!</h2>
                  <p className="text-sm text-gray-400">&quot;{editableName}&quot; has been added to your library</p>
                </div>
                <div className="mt-6 flex justify-center gap-3">
                  <Button variant="ghost" onClick={handleReset}>
                    Import Another
                  </Button>
                  <Button variant="ghost" onClick={() => router.push(BINARY_EDITOR_PATH)}>
                    Go to Library
                  </Button>
                  {importedId && (
                    <Button variant="cyan" onClick={() => router.push(editHref(importedId))}>
                      Open in Editor
                    </Button>
                  )}
                </div>
              </>
            ) : (
              /* Preview state */
              <>
                <h2 className="text-lg font-medium text-white mb-4">Import Preview</h2>

                {/* Editable name field */}
                <div className="mb-4">
                  <label htmlFor={`${fieldId}-document-name`} className="block text-xs text-gray-400 mb-1">Document Name</label>
                  <TextInput
                    id={`${fieldId}-document-name`}
                    type="text"
                    value={editableName}
                    onChange={(e) => setEditableName(e.target.value)}
                    placeholder="Enter document name"
                  />
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Format:</span>
                    <span className="text-white">{getFormatInfo(importResult.format)?.name ?? importResult.format}</span>
                  </div>
                  {importResult.fileName && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">File:</span>
                      <span className="text-white">{importResult.fileName}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-gray-400">Size:</span>
                    <span className="text-white">
                      {formatFileSize(importResult.data.length)}
                      <span className="text-gray-400 ml-1">({importResult.data.length.toLocaleString()} bytes)</span>
                    </span>
                  </div>
                  {importResult.startAddress !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Address Range:</span>
                      <span className="text-white font-mono">
                        {formatOffsetHex(importResult.startAddress, 4)} - {formatOffsetHex(importResult.endAddress ?? importResult.startAddress, 4)}
                      </span>
                    </div>
                  )}
                  {importResult.entryPoint !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Entry Point:</span>
                      <span className="text-white font-mono">
                        {formatOffsetHex(importResult.entryPoint, 4)}
                      </span>
                    </div>
                  )}
                </div>

                {importResult.warnings.length > 0 && (
                  <div className="mt-4 p-3 bg-retro-amber/10 border border-retro-amber/30 rounded">
                    <h3 className="text-sm font-medium text-retro-amber mb-2">Warnings</h3>
                    <ul className="text-xs text-gray-400 space-y-1">
                      {importResult.warnings.map((warning, i) => (
                        <li key={i}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Why the library did not take it. The file form below draws the page's error
                    too, but it is not there while this preview is. */}
                {error && (
                  <div role="alert" className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded">
                    <p className="text-sm text-red-400">{error.message}</p>
                  </div>
                )}

                <div className="mt-6 flex gap-3">
                  <Button variant="ghost" onClick={handleReset}>
                    Cancel
                  </Button>
                  <Button variant="cyan" onClick={handleImport} disabled={isImporting || !editableName.trim()}>
                    {isImporting ? "Importing..." : "Import to Library"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Format selection and file upload */}
      {!importResult && (
        <>
          {/* Format options grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto mb-8">
            {IMPORT_FORMATS.map((option) => {
              const look = FORMAT_LOOK[option.id];
              const colors = colorClasses[look.color];
              const isSelected = selectedFormat === option.id;
              return (
                <button
                  key={option.id}
                  onClick={() => setSelectedFormat(option.id)}
                  className={`
                        card-retro p-4 text-left transition-all group
                        border ${isSelected ? colors.selected : `${colors.border} ${colors.borderHover} ${colors.bg}`}
                      `}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`
                          w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0
                          ${colors.iconBg}
                        `}
                    >
                      <span className={colors.icon}>{look.icon}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-sm font-medium text-gray-200 group-hover:text-white transition-colors">
                        {option.name}
                      </h2>
                      <p className="text-xs text-gray-400 group-hover:text-gray-400 transition-colors mt-0.5">
                        {option.description}
                      </p>
                    </div>
                    {isSelected && <CircleCheckIcon className="w-5 h-5 text-retro-cyan flex-shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* File upload section */}
          <div className="max-w-xl mx-auto">
            <FileDropZone
              onFiles={handleFileSelect}
              accept={getAcceptAttribute()}
              disabled={isImporting}
              // The zone is a button, and a button is read by its name: all it shows is in it.
              ariaLabel={`${uploadPrompt}. ${formatHint}`}
              className={`border-2 border-dashed border-retro-grid/50 rounded-lg p-8 text-center hover:border-retro-cyan/50 transition-colors ${
                isImporting ? "opacity-50 pointer-events-none" : ""
              }`}
            >
              <div className="cursor-pointer flex flex-col items-center">
                <UploadIcon className="w-12 h-12 text-gray-400 mb-4" />
                <span className="text-gray-300 mb-1">{uploadPrompt}</span>
                <span className="text-xs text-gray-400">{formatHint}</span>
              </div>
            </FileDropZone>

            {/* Error display */}
            {error && (
              <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                <p className="text-sm text-red-400">{error.message}</p>
                {error.content !== undefined && (
                  <pre className="mt-2 px-3 py-2 bg-retro-dark/60 rounded text-xs font-mono text-gray-300 overflow-x-auto">
                    {error.line !== undefined ? `${error.line}: ` : ""}
                    {error.content}
                  </pre>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </PageLayout>
  );
}
