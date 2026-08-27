"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { TagInput } from "@/core/components/TagInput";
import { PlusIcon, SearchIcon } from "@/core/components/icons/UIIcons";
import { CopyIcon } from "@/core/components/icons/ActionIcons";
import { ManufacturerSystemSelect } from "@/core/components/selectors/ManufacturerSystemSelect";
import { GeneralRomChipSelect } from "@/tools/binary-editor/components/selectors/GeneralRomChipSelect";
import { ImportStepIndicator } from "@/core/components/wizard/ImportStepIndicator";
import { LibraryCardCompact } from "@/tools/binary-editor/components/library/LibraryCard";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

type SourceMode = "empty" | "copy";
type WizardStep = 1 | 2 | 3;
type FillPattern = "zero" | "ff" | "aa" | "55" | "random";

/** Common file size presets in bytes */
/** The largest file the wizard will make. Five megabytes of zeroes is plenty. */
const MAX_NEW_FILE_SIZE = 5_242_880;

const SIZE_PRESETS = [
  { label: "1 KB", bytes: 1024 },
  { label: "2 KB", bytes: 2048 },
  { label: "4 KB", bytes: 4096 },
  { label: "8 KB", bytes: 8192 },
  { label: "16 KB", bytes: 16384 },
  { label: "32 KB", bytes: 32768 },
  { label: "64 KB", bytes: 65536 },
  { label: "128 KB", bytes: 131072 },
  { label: "256 KB", bytes: 262144 },
  { label: "512 KB", bytes: 524288 },
  { label: "1 MB", bytes: 1048576 },
  { label: "2 MB", bytes: 2097152 },
  { label: "4 MB", bytes: 4194304 },
];

/**
 * Add view for the Binary ROM Editor - Multi-step wizard to create new binary document
 */
export function Page() {
  const router = useRouter();
  const library = useBinaryLibrary({ includeCharacterRoms: true });

  // Current step
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: Metadata state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [system, setSystem] = useState("");
  const [chip, setChip] = useState("");
  const [locale, setLocale] = useState("");
  const [source, setSource] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  // Step 2: Source mode
  const [sourceMode, setSourceMode] = useState<SourceMode>("empty");

  // Step 3a: Empty document configuration
  const [fileSize, setFileSize] = useState(4096); // Default 4KB
  // What is in the field, which is not always a size the tool will accept.
  const [fileSizeText, setFileSizeText] = useState("4096");
  const [fileSizeError, setFileSizeError] = useState<string | null>(null);
  const [fillPattern, setFillPattern] = useState<FillPattern>("zero");

  // Step 3b: Copy source selection
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Saving state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Get selected source document
  const selectedSource = useMemo(() => {
    if (!selectedSourceId) return null;
    return library.documents.find((d) => d.metadata.id === selectedSourceId) || null;
  }, [library.documents, selectedSourceId]);

  // Filter documents for selection (exclude character ROMs from copy - they need special handling)
  const filteredDocs = useMemo(() => {
    // Only include non-character ROM documents for copying
    const copyableDocs = library.documents.filter((doc) => !library.isCharacterRom(doc));

    if (!searchQuery.trim()) return copyableDocs;
    const query = searchQuery.toLowerCase();
    return copyableDocs.filter(
      (doc) =>
        doc.metadata.name.toLowerCase().includes(query) ||
        (doc.metadata.description?.toLowerCase().includes(query) ?? false),
    );
  }, [library, searchQuery]);

  // Step labels
  const stepLabels = useMemo(() => {
    if (sourceMode === "copy") {
      return ["Details", "Source", "Select"];
    }
    return ["Details", "Source", "Size"];
  }, [sourceMode]);

  const totalSteps = 3;

  // Step validation
  const canProceedStep1 = name.trim().length > 0;
  const canProceedStep3 = sourceMode === "empty" || selectedSourceId !== null;
  const canSave = canProceedStep1 && canProceedStep3;

  // Handlers
  const handleNext = useCallback(() => {
    if (step < totalSteps) {
      setStep((step + 1) as WizardStep);
    }
  }, [step]);

  const handleBack = useCallback(() => {
    if (step > 1) {
      setStep((step - 1) as WizardStep);
    }
  }, [step]);

  const handleSourceModeChange = useCallback((mode: SourceMode) => {
    setSourceMode(mode);
    // Reset source selection when switching modes
    if (mode === "empty") {
      setSelectedSourceId(null);
    }
  }, []);

  /** A preset is always valid, so it clears any error the field was showing. */
  const handlePresetSize = useCallback((bytes: number) => {
    setFileSize(bytes);
    setFileSizeText(String(bytes));
    setFileSizeError(null);
  }, []);

  const handleSelectSource = useCallback((doc: SerializedBinaryDocument) => {
    setSelectedSourceId(doc.metadata.id);
  }, []);

  /*
   * Out-of-range sizes were dropped on the floor.
   *
   * Typing 0, or 99999999, left `fileSize` at whatever it had been and the field
   * snapped back to it with no message — so the user got a 4096-byte file after
   * asking for something else, and nothing said why. The field now keeps what
   * was typed and says what is wrong with it, which is also what disables Next.
   */
  const handleFileSizeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setFileSizeText(raw);

    const value = parseInt(raw, 10);
    if (raw.trim() === "") {
      setFileSizeError("Enter a size.");
    } else if (isNaN(value) || value < 1) {
      setFileSizeError("Size must be at least 1 byte.");
    } else if (value > MAX_NEW_FILE_SIZE) {
      setFileSizeError(`Size must be at most ${MAX_NEW_FILE_SIZE.toLocaleString()} bytes (5 MB).`);
    } else {
      setFileSizeError(null);
      setFileSize(value);
    }
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      setSaveError("Please provide a name for the document");
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);

      const now = Date.now();
      const id = crypto.randomUUID();

      let data: Uint8Array;

      if (sourceMode === "copy" && selectedSource) {
        // Copy from existing document
        const sourceDoc = await library.getById(selectedSource.metadata.id);
        if (sourceDoc) {
          data = new Uint8Array(sourceDoc.data);
        } else {
          throw new Error("Failed to load source document");
        }
      } else {
        // Create empty document with fill pattern
        data = new Uint8Array(fileSize);
        if (fillPattern === "ff") {
          data.fill(0xff);
        } else if (fillPattern === "aa") {
          data.fill(0xaa);
        } else if (fillPattern === "55") {
          data.fill(0x55);
        } else if (fillPattern === "random") {
          crypto.getRandomValues(data);
        }
        // "zero" is default (Uint8Array is already zero-filled)
      }

      const newDoc: BinaryDocument = {
        id,
        name: name.trim(),
        data,
        metadata: {
          id,
          name: name.trim(),
          fileName: "",
          fileSize: data.length,
          createdAt: now,
          updatedAt: now,
          origin: sourceMode === "copy" ? "created" : "created",
          description: description.trim() || undefined,
          manufacturer: manufacturer.trim() || undefined,
          system: system.trim() || undefined,
          chip: chip.trim() || undefined,
          locale: locale.trim() || undefined,
          source: source.trim() || "yourself",
          tags: tags.length > 0 ? tags : undefined,
        },
        regions: [],
        bookmarks: [],
      };

      await library.save(newDoc);
      router.push(`/tools/binary-rom-editor/edit?id=${id}`);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Failed to save document");
    } finally {
      setSaving(false);
    }
  }, [
    name,
    description,
    manufacturer,
    system,
    chip,
    locale,
    source,
    tags,
    sourceMode,
    selectedSource,
    fileSize,
    fillPattern,
    library,
    router,
  ]);

  return (
    <PageLayout
      title="Create Binary Document"
      titleColor="amber"
      backUrl="/tools/binary-rom-editor"
      backText="Back to Library"
    >
      {/* Step indicator */}
      <ImportStepIndicator currentStep={step} totalSteps={totalSteps} labels={stepLabels} />

      {/* Step content */}
      <div className="max-w-2xl mx-auto">
        {/* Step 1: Metadata */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-lg font-medium text-gray-200 mb-2">Document Details</h2>
              <p className="text-sm text-gray-400">Add information about this binary document</p>
            </div>

            <div className="card-retro p-6 space-y-6">
              {/* Name */}
              <div>
                <label htmlFor="name" className="block text-sm text-gray-300 mb-1">
                  Name <span className="text-retro-pink">*</span>
                </label>
                <input
                  type="text"
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My Binary Document"
                  autoFocus
                  className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
                />
              </div>

              {/* Description */}
              <div>
                <label htmlFor="description" className="block text-sm text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description..."
                  rows={2}
                  className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan resize-none"
                />
              </div>

              {/* Manufacturer and System */}
              <div>
                <label className="block text-sm text-gray-300 mb-1">Manufacturer & System</label>
                <ManufacturerSystemSelect
                  manufacturer={manufacturer}
                  system={system}
                  onManufacturerChange={setManufacturer}
                  onSystemChange={setSystem}
                />
              </div>

              {/* ROM Chip */}
              <div>
                <label className="block text-sm text-gray-300 mb-1">ROM Chip</label>
                <GeneralRomChipSelect chip={chip} onChipChange={setChip} />
              </div>

              {/* Locale */}
              <div>
                <label htmlFor="locale" className="block text-sm text-gray-300 mb-1">
                  Locale
                </label>
                <input
                  type="text"
                  id="locale"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                  placeholder="e.g., US, UK, German, Japanese"
                  className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
                />
              </div>

              {/* Source */}
              <div>
                <label htmlFor="source" className="block text-sm text-gray-300 mb-1">
                  Source
                </label>
                <input
                  type="text"
                  id="source"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="Where did this ROM come from?"
                  className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
                />
              </div>

              {/* Tags */}
              <div>
                <label htmlFor="add-tags-input" className="block text-sm text-gray-300 mb-1">
                  Tags
                </label>
                <TagInput
                  tags={tags}
                  onTagsChange={setTags}
                  placeholder="Add tags (comma to add)"
                  idPrefix="add-tags"
                />
                <p className="mt-1 text-xs text-gray-400">Press comma or Enter to add a tag</p>
              </div>
            </div>

            {/* Navigation */}
            <div className="flex justify-end pt-4">
              <Button onClick={handleNext} disabled={!canProceedStep1} variant="cyan">
                Next
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Source Selection */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-lg font-medium text-gray-200 mb-2">Document Source</h2>
              <p className="text-sm text-gray-400">Choose how to create your document</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Create Empty */}
              <button
                onClick={() => handleSourceModeChange("empty")}
                className={`
                      p-6 rounded-lg border-2 text-left transition-all
                      ${
                        sourceMode === "empty"
                          ? "border-retro-pink bg-retro-pink/10"
                          : "border-retro-grid/50 hover:border-retro-grid"
                      }
                    `}
              >
                <div className="w-10 h-10 rounded-full bg-retro-purple/30 flex items-center justify-center mb-3">
                  <PlusIcon className="w-5 h-5 text-retro-pink" />
                </div>
                <h3 className="text-sm font-medium text-gray-200 mb-1">Create Empty</h3>
                <p className="text-xs text-gray-400">Start with a blank document</p>
              </button>

              {/* Copy from Existing */}
              <button
                onClick={() => handleSourceModeChange("copy")}
                className={`
                      p-6 rounded-lg border-2 text-left transition-all
                      ${
                        sourceMode === "copy"
                          ? "border-retro-cyan bg-retro-cyan/10"
                          : "border-retro-grid/50 hover:border-retro-grid"
                      }
                    `}
              >
                <div className="w-10 h-10 rounded-full bg-retro-cyan/20 flex items-center justify-center mb-3">
                  <CopyIcon className="w-5 h-5 text-retro-cyan" />
                </div>
                <h3 className="text-sm font-medium text-gray-200 mb-1">Copy from Existing</h3>
                <p className="text-xs text-gray-400">Use another document as base</p>
              </button>
            </div>

            {/* Navigation */}
            <div className="flex justify-between pt-4">
              <Button onClick={handleBack} variant="ghost">
                Back
              </Button>
              <Button onClick={handleNext} variant="cyan">
                Next
              </Button>
            </div>
          </div>
        )}

        {/* Step 3a: Size Configuration (Empty mode) */}
        {step === 3 && sourceMode === "empty" && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-lg font-medium text-gray-200 mb-2">Document Size</h2>
              <p className="text-sm text-gray-400">Configure the size and initial content</p>
            </div>

            <div className="card-retro p-6 space-y-6">
              {/* File Size */}
              <div>
                <h3 className="text-sm font-medium text-gray-300 mb-3">File Size (bytes)</h3>
                <input
                  type="number"
                  id="fileSize"
                  min={1}
                  max={MAX_NEW_FILE_SIZE}
                  value={fileSizeText}
                  onChange={handleFileSizeChange}
                  aria-invalid={fileSizeError !== null}
                  aria-describedby="fileSize-help"
                  className={`w-full px-3 py-2 bg-retro-dark border rounded text-sm text-white focus:outline-none mb-3 ${
                    fileSizeError
                      ? "border-red-500/70 focus:border-red-400"
                      : "border-retro-grid/50 focus:border-retro-cyan"
                  }`}
                />
                <p
                  id="fileSize-help"
                  className={`text-xs mb-3 ${fileSizeError ? "text-red-400" : "text-gray-400"}`}
                >
                  {fileSizeError ?? "Enter any size up to 5 MB, or use the presets below"}
                </p>

                {/* Quick presets */}
                <div className="flex flex-wrap gap-2">
                  {SIZE_PRESETS.map((preset) => (
                    <button
                      key={preset.bytes}
                      onClick={() => handlePresetSize(preset.bytes)}
                      className={`
                            px-2 py-1 text-xs rounded border transition-all
                            ${
                              fileSize === preset.bytes
                                ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                                : "border-retro-grid/50 text-gray-400 hover:border-retro-grid hover:text-gray-300"
                            }
                          `}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fill Pattern */}
              <div>
                <h3 className="text-sm font-medium text-gray-300 mb-3">Initial Fill Pattern</h3>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => setFillPattern("zero")}
                    className={`
                          flex-1 min-w-[80px] p-3 rounded border text-center transition-all
                          ${
                            fillPattern === "zero"
                              ? "border-retro-cyan bg-retro-cyan/10"
                              : "border-retro-grid/50 hover:border-retro-grid"
                          }
                        `}
                  >
                    <div className="text-sm font-mono text-gray-300">0x00</div>
                    <div className="text-xs text-gray-400 mt-1">All zeros</div>
                  </button>
                  <button
                    onClick={() => setFillPattern("ff")}
                    className={`
                          flex-1 min-w-[80px] p-3 rounded border text-center transition-all
                          ${
                            fillPattern === "ff"
                              ? "border-retro-cyan bg-retro-cyan/10"
                              : "border-retro-grid/50 hover:border-retro-grid"
                          }
                        `}
                  >
                    <div className="text-sm font-mono text-gray-300">0xFF</div>
                    <div className="text-xs text-gray-400 mt-1">All ones</div>
                  </button>
                  <button
                    onClick={() => setFillPattern("aa")}
                    className={`
                          flex-1 min-w-[80px] p-3 rounded border text-center transition-all
                          ${
                            fillPattern === "aa"
                              ? "border-retro-cyan bg-retro-cyan/10"
                              : "border-retro-grid/50 hover:border-retro-grid"
                          }
                        `}
                  >
                    <div className="text-sm font-mono text-gray-300">0xAA</div>
                    <div className="text-xs text-gray-400 mt-1">10101010</div>
                  </button>
                  <button
                    onClick={() => setFillPattern("55")}
                    className={`
                          flex-1 min-w-[80px] p-3 rounded border text-center transition-all
                          ${
                            fillPattern === "55"
                              ? "border-retro-cyan bg-retro-cyan/10"
                              : "border-retro-grid/50 hover:border-retro-grid"
                          }
                        `}
                  >
                    <div className="text-sm font-mono text-gray-300">0x55</div>
                    <div className="text-xs text-gray-400 mt-1">01010101</div>
                  </button>
                  <button
                    onClick={() => setFillPattern("random")}
                    className={`
                          flex-1 min-w-[80px] p-3 rounded border text-center transition-all
                          ${
                            fillPattern === "random"
                              ? "border-retro-cyan bg-retro-cyan/10"
                              : "border-retro-grid/50 hover:border-retro-grid"
                          }
                        `}
                  >
                    <div className="text-sm font-mono text-gray-300">???</div>
                    <div className="text-xs text-gray-400 mt-1">Random</div>
                  </button>
                </div>
              </div>
            </div>

            {/* Error message */}
            {saveError && <div className="text-sm text-red-400 text-center">{saveError}</div>}

            {/* Navigation */}
            <div className="flex justify-between pt-4">
              <Button onClick={handleBack} variant="ghost">
                Back
              </Button>
              <Button onClick={handleSave} disabled={!canSave || saving} variant="pink">
                {saving ? "Creating..." : "Create & Edit"}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3b: Select Source (Copy mode) */}
        {step === 3 && sourceMode === "copy" && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-lg font-medium text-gray-200 mb-2">Select Source</h2>
              <p className="text-sm text-gray-400">Choose a document to copy from</p>
            </div>

            {/* Search */}
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search documents..."
                className="w-full px-3 py-2 pl-10 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            </div>

            {/* Document list */}
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {library.loading ? (
                <div className="text-center py-8 text-gray-400">Loading...</div>
              ) : filteredDocs.length === 0 ? (
                <div className="text-center py-8 text-gray-400">No documents found</div>
              ) : (
                filteredDocs.map((doc) => (
                  <LibraryCardCompact
                    key={doc.metadata.id}
                    document={doc}
                    isSelected={selectedSourceId === doc.metadata.id}
                    onClick={() => handleSelectSource(doc)}
                  />
                ))
              )}
            </div>

            {/* Selected info */}
            {selectedSource && (
              <div className="text-xs text-gray-400 text-center">
                Selected: {selectedSource.metadata.name} ({selectedSource.metadata.fileSize.toLocaleString()} bytes)
              </div>
            )}

            {/* Error message */}
            {saveError && <div className="text-sm text-red-400 text-center">{saveError}</div>}

            {/* Navigation */}
            <div className="flex justify-between pt-4">
              <Button onClick={handleBack} variant="ghost">
                Back
              </Button>
              <Button onClick={handleSave} disabled={!canSave || saving} variant="pink">
                {saving ? "Creating..." : "Create & Edit"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
