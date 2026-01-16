"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { NeonText } from "@/components/effects/NeonText";
import { TagInput } from "@/components/ui/TagInput";
import { ManufacturerSystemSelect } from "@/components/character-editor/selectors/ManufacturerSystemSelect";
import { GeneralRomChipSelect } from "@/components/binary-editor/selectors/GeneralRomChipSelect";
import { ImportStepIndicator } from "@/components/character-editor/import/ImportStepIndicator";
import { LibraryCardCompact } from "@/components/binary-editor/library/LibraryCard";
import { useBinaryLibrary } from "@/hooks/binary-editor/useBinaryLibrary";
import type { BinaryDocument, SerializedBinaryDocument } from "@/lib/binary-editor/types";

type SourceMode = "empty" | "copy";
type WizardStep = 1 | 2 | 3;
type FillPattern = "zero" | "ff" | "aa" | "55" | "random";

/** Common file size presets in bytes */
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
export function AddView() {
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
    const copyableDocs = library.documents.filter(
      (doc) => !library.isCharacterRom(doc)
    );

    if (!searchQuery.trim()) return copyableDocs;
    const query = searchQuery.toLowerCase();
    return copyableDocs.filter(
      (doc) =>
        doc.metadata.name.toLowerCase().includes(query) ||
        (doc.metadata.description?.toLowerCase().includes(query) ?? false)
    );
  }, [library.documents, library.isCharacterRom, searchQuery]);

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

  const handleSelectSource = useCallback((doc: SerializedBinaryDocument) => {
    setSelectedSourceId(doc.metadata.id);
  }, []);

  const handleFileSizeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseInt(e.target.value, 10);
      if (!isNaN(value) && value >= 1 && value <= 5242880) {
        // Max 5MB
        setFileSize(value);
      }
    },
    []
  );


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
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container size="default">
          {/* Page header */}
          <div className="mb-6">
            <Link
              href="/tools/binary-rom-editor"
              className="text-xs text-gray-500 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
            >
              <svg
                className="w-3 h-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Back to Library
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">Create Binary Document</NeonText>
            </h1>
          </div>

          {/* Step indicator */}
          <ImportStepIndicator
            currentStep={step}
            totalSteps={totalSteps}
            labels={stepLabels}
          />

          {/* Step content */}
          <div className="max-w-2xl mx-auto">
            {/* Step 1: Metadata */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <h2 className="text-lg font-medium text-gray-200 mb-2">
                    Document Details
                  </h2>
                  <p className="text-sm text-gray-400">
                    Add information about this binary document
                  </p>
                </div>

                <div className="card-retro p-6 space-y-6">
                  {/* Name */}
                  <div>
                    <label
                      htmlFor="name"
                      className="block text-sm text-gray-300 mb-1"
                    >
                      Name <span className="text-retro-pink">*</span>
                    </label>
                    <input
                      type="text"
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="My Binary Document"
                      autoFocus
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <label
                      htmlFor="description"
                      className="block text-sm text-gray-300 mb-1"
                    >
                      Description
                    </label>
                    <textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional description..."
                      rows={2}
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan resize-none"
                    />
                  </div>

                  {/* Manufacturer and System */}
                  <div>
                    <label className="block text-sm text-gray-300 mb-1">
                      Manufacturer & System
                    </label>
                    <ManufacturerSystemSelect
                      manufacturer={manufacturer}
                      system={system}
                      onManufacturerChange={setManufacturer}
                      onSystemChange={setSystem}
                    />
                  </div>

                  {/* ROM Chip */}
                  <div>
                    <label className="block text-sm text-gray-300 mb-1">
                      ROM Chip
                    </label>
                    <GeneralRomChipSelect
                      chip={chip}
                      onChipChange={setChip}
                    />
                  </div>

                  {/* Locale */}
                  <div>
                    <label
                      htmlFor="locale"
                      className="block text-sm text-gray-300 mb-1"
                    >
                      Locale
                    </label>
                    <input
                      type="text"
                      id="locale"
                      value={locale}
                      onChange={(e) => setLocale(e.target.value)}
                      placeholder="e.g., US, UK, German, Japanese"
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
                    />
                  </div>

                  {/* Source */}
                  <div>
                    <label
                      htmlFor="source"
                      className="block text-sm text-gray-300 mb-1"
                    >
                      Source
                    </label>
                    <input
                      type="text"
                      id="source"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      placeholder="Where did this ROM come from?"
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
                    />
                  </div>

                  {/* Tags */}
                  <div>
                    <label
                      htmlFor="add-tags-input"
                      className="block text-sm text-gray-300 mb-1"
                    >
                      Tags
                    </label>
                    <TagInput
                      tags={tags}
                      onTagsChange={setTags}
                      placeholder="Add tags (comma to add)"
                      idPrefix="add-tags"
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Press comma or Enter to add a tag
                    </p>
                  </div>
                </div>

                {/* Navigation */}
                <div className="flex justify-end pt-4">
                  <Button
                    onClick={handleNext}
                    disabled={!canProceedStep1}
                    variant="cyan"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Source Selection */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <h2 className="text-lg font-medium text-gray-200 mb-2">
                    Document Source
                  </h2>
                  <p className="text-sm text-gray-400">
                    Choose how to create your document
                  </p>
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
                      <svg
                        className="w-5 h-5 text-retro-pink"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 4v16m8-8H4"
                        />
                      </svg>
                    </div>
                    <h3 className="text-sm font-medium text-gray-200 mb-1">
                      Create Empty
                    </h3>
                    <p className="text-xs text-gray-500">
                      Start with a blank document
                    </p>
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
                      <svg
                        className="w-5 h-5 text-retro-cyan"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                    <h3 className="text-sm font-medium text-gray-200 mb-1">
                      Copy from Existing
                    </h3>
                    <p className="text-xs text-gray-500">
                      Use another document as base
                    </p>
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
                  <h2 className="text-lg font-medium text-gray-200 mb-2">
                    Document Size
                  </h2>
                  <p className="text-sm text-gray-400">
                    Configure the size and initial content
                  </p>
                </div>

                <div className="card-retro p-6 space-y-6">
                  {/* File Size */}
                  <div>
                    <h3 className="text-sm font-medium text-gray-300 mb-3">
                      File Size (bytes)
                    </h3>
                    <input
                      type="number"
                      id="fileSize"
                      min={1}
                      max={5242880}
                      value={fileSize}
                      onChange={handleFileSizeChange}
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan mb-3"
                    />
                    <p className="text-xs text-gray-500 mb-3">
                      Enter any size up to 5 MB, or use the presets below
                    </p>

                    {/* Quick presets */}
                    <div className="flex flex-wrap gap-2">
                      {SIZE_PRESETS.map((preset) => (
                        <button
                          key={preset.bytes}
                          onClick={() => setFileSize(preset.bytes)}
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
                    <h3 className="text-sm font-medium text-gray-300 mb-3">
                      Initial Fill Pattern
                    </h3>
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
                        <div className="text-sm font-mono text-gray-300">
                          0x00
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          All zeros
                        </div>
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
                        <div className="text-sm font-mono text-gray-300">
                          0xFF
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          All ones
                        </div>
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
                        <div className="text-sm font-mono text-gray-300">
                          0xAA
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          10101010
                        </div>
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
                        <div className="text-sm font-mono text-gray-300">
                          0x55
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          01010101
                        </div>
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
                        <div className="text-sm font-mono text-gray-300">
                          ???
                        </div>
                        <div className="text-xs text-gray-500 mt-1">Random</div>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Error message */}
                {saveError && (
                  <div className="text-sm text-red-400 text-center">
                    {saveError}
                  </div>
                )}

                {/* Navigation */}
                <div className="flex justify-between pt-4">
                  <Button onClick={handleBack} variant="ghost">
                    Back
                  </Button>
                  <Button
                    onClick={handleSave}
                    disabled={!canSave || saving}
                    variant="pink"
                  >
                    {saving ? "Creating..." : "Create & Edit"}
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3b: Select Source (Copy mode) */}
            {step === 3 && sourceMode === "copy" && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <h2 className="text-lg font-medium text-gray-200 mb-2">
                    Select Source
                  </h2>
                  <p className="text-sm text-gray-400">
                    Choose a document to copy from
                  </p>
                </div>

                {/* Search */}
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search documents..."
                    className="w-full px-3 py-2 pl-10 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
                  />
                  <svg
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>

                {/* Document list */}
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {library.loading ? (
                    <div className="text-center py-8 text-gray-500">
                      Loading...
                    </div>
                  ) : filteredDocs.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      No documents found
                    </div>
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
                  <div className="text-xs text-gray-500 text-center">
                    Selected: {selectedSource.metadata.name} (
                    {selectedSource.metadata.fileSize.toLocaleString()} bytes)
                  </div>
                )}

                {/* Error message */}
                {saveError && (
                  <div className="text-sm text-red-400 text-center">
                    {saveError}
                  </div>
                )}

                {/* Navigation */}
                <div className="flex justify-between pt-4">
                  <Button onClick={handleBack} variant="ghost">
                    Back
                  </Button>
                  <Button
                    onClick={handleSave}
                    disabled={!canSave || saving}
                    variant="pink"
                  >
                    {saving ? "Creating..." : "Create & Edit"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
