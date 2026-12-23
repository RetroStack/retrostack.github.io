"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Container } from "@/core/components/Container";
import { Button } from "@/core/components/Button";
import { NeonText } from "@/core/components/NeonText";
import { ImportDropZone } from "@/tools/character-editor/components/import/ImportDropZone";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { ImportStepIndicator } from "@/core/components/wizard/ImportStepIndicator";
import { DimensionPresetSelector } from "@/tools/character-editor/components/selectors/DimensionPresetSelector";
import { MetadataStep } from "@/tools/character-editor/components/import/MetadataStep";
import { PaddingDirectionSelector } from "@/tools/character-editor/components/selectors/PaddingDirectionSelector";
import { BitDirectionSelector } from "@/tools/character-editor/components/selectors/BitDirectionSelector";
import { ByteOrderSelector } from "@/tools/character-editor/components/selectors/ByteOrderSelector";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { useToolEditorReturn } from "@/core/hooks/useToolContext";
import {
  CharacterSetConfig,
  PaddingDirection,
  BitDirection,
  ByteOrder,
  createDefaultConfig,
} from "@/tools/character-editor/lib/types";
import { parseCharacterRom } from "@/tools/character-editor/lib/import/binary";
import { EXAMPLE_FILES, fetchExample, fileBaseName, type ExampleFile, skipLeadingBytes, suggestedSkipBytes } from "@/tools/character-editor/lib/import/importFiles";
import { importedSet } from "@/tools/character-editor/lib/library/newSets";
import { saveUnderFreeName } from "@/tools/character-editor/lib/library/setActions";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { importBinary, type HandedOffBytes } from "@/tools/character-editor/lib/agent/imports";
import { IMPORT_BINARY_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { calculateCharacterCount, formatFileSize } from "@/tools/character-editor/lib/utils";
import {
  getCharacterEditorNavData,
  getNavDataBytes,
  isFromBinaryEditor,
} from "@/core/lib/rom/handoff";
import { errorMessage } from "@/core/lib/errors";

type WizardStep = 1 | 2 | 3;

const STEP_LABELS = ["Upload", "Metadata", "Configure"];

/**
 * Binary import view - Multi-step wizard for importing binary ROM files
 */
export function Page() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { save, nameExists } = useCharacterLibrary();
  const { buildEditorReturnParams } = useToolEditorReturn();
  const editorParams = buildEditorReturnParams();
  const importHubUrl = editorParams
    ? `/tools/character-rom-editor/import?${editorParams}`
    : "/tools/character-rom-editor/import";

  // Track if data came from Binary Editor
  const [fromBinaryEditor, setFromBinaryEditor] = useState(false);
  const [sourceInfo, setSourceInfo] = useState<{
    offset: number;
    endOffset: number;
  } | null>(null);

  // What the Binary ROM Editor sent, kept for the agent's import call
  const [handedOff, setHandedOff] = useState<HandedOffBytes | null>(null);

  useAgentTools(IMPORT_BINARY_SPECS, {
    charrom_import_binary: (input) => importBinary(input, { save, nameExists, push: router.push, handedOff }),
    charrom_go_to: charromGoToBinding(router.push),
  });

  // Current step
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: File state
  const [file, setFile] = useState<File | null>(null);
  const [fileData, setFileData] = useState<ArrayBuffer | null>(null);
  // Bytes at the file's start that are not the ROM: a load address, a header.
  const [skipBytes, setSkipBytes] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Step 2: Metadata state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [system, setSystem] = useState("");
  const [chip, setChip] = useState("");
  const [locale, setLocale] = useState("");
  const [source, setSource] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  // Step 3: Config state
  const [config, setConfig] = useState<CharacterSetConfig>(createDefaultConfig());

  // Saving state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Load data from Binary Editor if coming from there
  useEffect(() => {
    if (isFromBinaryEditor(searchParams)) {
      const navData = getCharacterEditorNavData();
      if (navData) {
        const bytes = getNavDataBytes(navData);
        if (bytes) {
          // Create an ArrayBuffer copy from the Uint8Array
          const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

          // Create a virtual File object
          const virtualFile = new File([arrayBuffer], navData.fileName, {
            type: "application/octet-stream",
          });

          setFile(virtualFile);
          setFileData(arrayBuffer);
          setHandedOff({ bytes: arrayBuffer, name: navData.fileName, width: navData.width, height: navData.height });
          setFromBinaryEditor(true);
          setSourceInfo({
            offset: navData.sourceOffset,
            endOffset: navData.sourceEndOffset,
          });

          // Pre-fill dimensions from detected config
          setConfig((prev) => ({
            ...prev,
            width: navData.width,
            height: navData.height,
          }));

          // Pre-fill name
          setName(navData.fileName);

          // Skip to step 2 since we already have the file
          setStep(2);
        }
      }
    }
  }, [searchParams]);

  // The ROM in the file: what follows the bytes to skip
  const romData = useMemo(() => (fileData ? skipLeadingBytes(fileData, skipBytes) : null), [fileData, skipBytes]);

  // Parse characters from file data
  const characters = useMemo(() => {
    if (!romData) return [];
    try {
      return parseCharacterRom(romData, config);
    } catch {
      return [];
    }
  }, [romData, config]);

  // Calculate character count for preview info
  const characterCount = useMemo(() => {
    if (!romData?.byteLength) return 0;
    return calculateCharacterCount(romData.byteLength, config);
  }, [romData, config]);

  const bytesPerChar = useMemo(() => {
    const bytesPerLine = Math.ceil(config.width / 8);
    return bytesPerLine * config.height;
  }, [config.width, config.height]);

  // Step validation
  const canProceedStep1 = file && fileData;
  const canProceedStep2 = name.trim().length > 0;
  const canSave = canProceedStep1 && canProceedStep2 && characters.length > 0;

  // Handlers
  const handleFileSelect = useCallback((selectedFile: File, data: ArrayBuffer) => {
    setFile(selectedFile);
    setFileData(data);
    // A .64c or a .prg starts with its load address; the field says so and can be changed.
    setSkipBytes(suggestedSkipBytes(selectedFile.name));
    setUploadError(null);

    setName(fileBaseName(selectedFile.name));
  }, []);

  const handleNext = useCallback(() => {
    if (step < 3) {
      setStep((step + 1) as WizardStep);
    }
  }, [step]);

  const handleBack = useCallback(() => {
    if (step > 1) {
      setStep((step - 1) as WizardStep);
    }
  }, [step]);

  const handleWidthChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value) && value >= 1 && value <= 16) {
      setConfig((prev) => ({ ...prev, width: value }));
    }
  }, []);

  const handleHeightChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value) && value >= 1 && value <= 16) {
      setConfig((prev) => ({ ...prev, height: value }));
    }
  }, []);

  const handlePaddingChange = useCallback((padding: PaddingDirection) => {
    setConfig((prev) => ({ ...prev, padding }));
  }, []);

  const handleBitDirectionChange = useCallback((bitDirection: BitDirection) => {
    setConfig((prev) => ({ ...prev, bitDirection }));
  }, []);

  const handleByteOrderChange = useCallback((byteOrder: ByteOrder) => {
    setConfig((prev) => ({ ...prev, byteOrder }));
  }, []);

  const handlePresetClick = useCallback((width: number, height: number) => {
    setConfig((prev) => ({ ...prev, width, height }));
  }, []);

  const handleLoadExample = useCallback(async (example: ExampleFile) => {
    try {
      setUploadError(null);

      const data = await fetchExample(example);

      // Create a File object for consistency
      const fileName = example.path.split("/").pop() || "example.bin";
      const exampleFile = new File([data], fileName, { type: "application/octet-stream" });

      setFile(exampleFile);
      setFileData(data);
      setSkipBytes(0);

      // Pre-fill metadata
      setName(example.suggestedName);
      setDescription(example.suggestedDescription);

      // Pre-fill config with suggested dimensions
      setConfig((prev) => ({
        ...prev,
        width: example.suggestedWidth,
        height: example.suggestedHeight,
      }));
    } catch (e) {
      setUploadError(errorMessage(e, "Failed to load example file"));
    }
  }, []);

  const handleSave = useCallback(
    async (openEditor: boolean = false) => {
      if (!fileData || !name.trim()) {
        setSaveError("Please provide a name for the character set");
        return;
      }

      try {
        setSaving(true);
        setSaveError(null);

        const characterSet = importedSet(
          { name, description, source, manufacturer, system, chip, locale, tags },
          "binary",
          characters,
          config,
        );
        const { id } = await saveUnderFreeName({ save, nameExists }, characterSet);

        if (openEditor) {
          router.push(`/tools/character-rom-editor/edit?id=${id}`);
        } else {
          router.push("/tools/character-rom-editor");
        }
      } catch (e) {
        setSaveError(errorMessage(e, "Failed to save character set"));
      } finally {
        setSaving(false);
      }
    },
    [fileData, name, description, source, manufacturer, system, chip, locale, tags, config, characters, save, nameExists, router],
  );

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container size="default">
          {/* Page header */}
          <div className="mb-6">
            {fromBinaryEditor ? (
              <Link
                href="/tools/binary-rom-editor/edit"
                className="text-xs text-gray-400 hover:text-retro-pink transition-colors mb-2 inline-flex items-center gap-1"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back to Binary Editor
              </Link>
            ) : (
              <Link
                href={importHubUrl}
                className="text-xs text-gray-400 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back to Import
              </Link>
            )}
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">{fromBinaryEditor ? "Import from Binary Editor" : "Import Binary ROM"}</NeonText>
            </h1>
            {fromBinaryEditor && sourceInfo && (
              <p className="text-sm text-gray-400 mt-2">
                Region at offset 0x{sourceInfo.offset.toString(16).toUpperCase()} - 0x
                {sourceInfo.endOffset.toString(16).toUpperCase()}
              </p>
            )}
          </div>

          {/* Step indicator */}
          <ImportStepIndicator currentStep={step} totalSteps={3} labels={STEP_LABELS} />

          {/* Step content */}
          <div className="max-w-2xl mx-auto">
            {/* Step 1: Upload */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <h2 className="text-lg font-medium text-gray-200 mb-2">Upload ROM File</h2>
                  <p className="text-sm text-gray-400">Select a binary ROM file containing character data</p>
                </div>

                <ImportDropZone
                  onFileSelect={handleFileSelect}
                  selectedFile={file}
                  loading={false}
                  error={uploadError}
                />

                {file && (
                  <div className="text-center text-sm text-gray-400">
                    <span className="text-retro-cyan">{file.name}</span>
                    <span className="mx-2">-</span>
                    <span>{formatFileSize(file.size)}</span>
                  </div>
                )}

                {/* Example files */}
                {EXAMPLE_FILES.length > 0 && (
                  <div className="card-retro p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <svg className="w-5 h-5 text-retro-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                      <h3 className="text-sm font-medium text-gray-200">Quick Start with Example Files</h3>
                    </div>
                    <div className="space-y-2">
                      {EXAMPLE_FILES.map((example) => (
                        <button
                          key={example.path}
                          onClick={() => handleLoadExample(example)}
                          className="w-full flex items-center gap-4 p-3 bg-retro-dark/50 border border-retro-grid/50 rounded-lg hover:border-retro-cyan hover:bg-retro-cyan/5 transition-all group"
                        >
                          <div className="w-10 h-10 rounded-lg bg-retro-purple/20 flex items-center justify-center flex-shrink-0">
                            <svg
                              className="w-5 h-5 text-retro-purple group-hover:text-retro-cyan transition-colors"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                              />
                            </svg>
                          </div>
                          <div className="flex-1 text-left">
                            <div className="text-sm font-medium text-gray-200 group-hover:text-retro-cyan transition-colors">
                              {example.name}
                            </div>
                            <div className="text-xs text-gray-400">{example.description}</div>
                          </div>
                          <svg
                            className="w-5 h-5 text-gray-600 group-hover:text-retro-cyan transition-colors"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Navigation */}
                <div className="flex justify-end pt-4">
                  <Button onClick={handleNext} disabled={!canProceedStep1} variant="cyan">
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Metadata */}
            {step === 2 && (
              <div className="space-y-6">
                <MetadataStep
                  name={name}
                  onNameChange={setName}
                  description={description}
                  onDescriptionChange={setDescription}
                  manufacturer={manufacturer}
                  onManufacturerChange={setManufacturer}
                  system={system}
                  onSystemChange={setSystem}
                  chip={chip}
                  onChipChange={setChip}
                  locale={locale}
                  onLocaleChange={setLocale}
                  source={source}
                  onSourceChange={setSource}
                  tags={tags}
                  onTagsChange={setTags}
                />

                {/* Navigation */}
                <div className="flex justify-between pt-4">
                  <Button onClick={handleBack} variant="ghost">
                    Back
                  </Button>
                  <Button onClick={handleNext} disabled={!canProceedStep2} variant="cyan">
                    Next
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Configure and Preview */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="text-center mb-6">
                  <h2 className="text-lg font-medium text-gray-200 mb-2">Configure Binary Format</h2>
                  <p className="text-sm text-gray-400">Adjust settings until the preview looks correct</p>
                </div>

                {/* Configuration */}
                <div className="card-retro p-4 space-y-5">
                  {/* Dimensions */}
                  <div>
                    <h3 className="text-sm font-medium text-gray-300 mb-3">Character Dimensions</h3>
                    <div className="grid grid-cols-2 gap-4 max-w-xs">
                      <div>
                        <label htmlFor="width" className="block text-xs text-gray-400 mb-1">
                          Width (pixels)
                        </label>
                        <input
                          type="number"
                          id="width"
                          min={1}
                          max={16}
                          value={config.width}
                          onChange={handleWidthChange}
                          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
                        />
                      </div>
                      <div>
                        <label htmlFor="height" className="block text-xs text-gray-400 mb-1">
                          Height (pixels)
                        </label>
                        <input
                          type="number"
                          id="height"
                          min={1}
                          max={16}
                          value={config.height}
                          onChange={handleHeightChange}
                          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
                        />
                      </div>
                    </div>

                    {/* Quick presets */}
                    <div className="mt-3">
                      <DimensionPresetSelector
                        currentWidth={config.width}
                        currentHeight={config.height}
                        onSelect={handlePresetClick}
                      />
                    </div>
                  </div>

                  {/* Bytes before the ROM */}
                  <div className="max-w-xs">
                    <label htmlFor="skip-bytes" className="block text-xs text-gray-400 mb-1">
                      Skip Leading Bytes
                    </label>
                    <input
                      type="number"
                      id="skip-bytes"
                      min={0}
                      max={file ? file.size : 0}
                      value={skipBytes}
                      onChange={(e) => {
                        const value = parseInt(e.target.value, 10);
                        setSkipBytes(Number.isNaN(value) ? 0 : Math.max(0, Math.min(value, file?.size ?? 0)));
                      }}
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">A header before the ROM: 2 for a .64c or .prg, which start with their load address.</p>
                  </div>

                  {/* Binary options row */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* Padding direction */}
                    <div>
                      <h3 className="text-sm font-medium text-gray-300 mb-2">Bit Padding</h3>
                      <PaddingDirectionSelector value={config.padding} onChange={handlePaddingChange} />
                    </div>

                    {/* Bit direction */}
                    <div>
                      <h3 className="text-sm font-medium text-gray-300 mb-2">Bit Direction</h3>
                      <BitDirectionSelector value={config.bitDirection} onChange={handleBitDirectionChange} />
                    </div>
                  </div>

                  {/* Byte order - only for multi-byte rows (width > 8) */}
                  {config.width > 8 && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-300 mb-2">Byte Order</h3>
                      <ByteOrderSelector value={config.byteOrder ?? "big"} onChange={handleByteOrderChange} />
                      <p className="text-xs text-gray-400 mt-1">Controls byte arrangement in multi-byte rows</p>
                    </div>
                  )}

                  {/* Stats */}
                  {file && (
                    <div className="text-xs text-gray-400 pt-2 border-t border-retro-grid/30">
                      {bytesPerChar} bytes/char = {characterCount} characters
                    </div>
                  )}
                </div>

                {/* Preview - full width, larger */}
                <div className="card-retro p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-gray-300">Preview</span>
                    <span className="text-xs text-gray-400">
                      {config.width}x{config.height} - {characters.length} character
                      {characters.length !== 1 ? "s" : ""} detected
                    </span>
                  </div>

                  {characters.length > 0 ? (
                    <div>
                      <div className="bg-black/50 rounded-lg p-4">
                        <CharacterPreview
                          characters={characters}
                          config={config}
                          maxCharacters={512}
                          maxWidth={600}
                          maxHeight={8192}
                          scale={2}
                        />
                      </div>
                      <p className="text-xs text-gray-400 mt-3">
                        If scrambled, try adjusting dimensions or bit settings above.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <svg
                        className="w-12 h-12 text-gray-600 mb-3"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <p className="text-sm text-gray-400">No characters detected</p>
                      <p className="text-xs text-gray-400 mt-1">Try adjusting the dimensions</p>
                    </div>
                  )}
                </div>

                {/* Error message */}
                {saveError && <div className="text-sm text-red-400 text-center">{saveError}</div>}

                {/* Navigation */}
                <div className="flex justify-between pt-4">
                  <Button onClick={handleBack} variant="ghost">
                    Back
                  </Button>
                  <div className="flex gap-3">
                    <Button onClick={() => handleSave(false)} disabled={!canSave || saving} variant="cyan">
                      {saving ? "Saving..." : "Save to Library"}
                    </Button>
                    <Button onClick={() => handleSave(true)} disabled={!canSave || saving} variant="pink">
                      {saving ? "Saving..." : "Save & Edit"}
                    </Button>
                  </div>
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
