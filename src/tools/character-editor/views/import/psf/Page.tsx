"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Container } from "@/core/components/Container";
import { Button } from "@/core/components/Button";
import { NeonText } from "@/core/components/NeonText";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { ImportStepIndicator } from "@/tools/character-editor/components/import/ImportStepIndicator";
import { MetadataStep } from "@/tools/character-editor/components/import/MetadataStep";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { useEditorReturn } from "@/tools/character-editor/hooks/useEditorReturn";
import { generateId } from "@/tools/character-editor/lib/types";
import {
  PsfFont,
  PsfImportOptions,
  parsePsfFont,
  psfToCharacters,
  getDefaultPsfImportOptions,
  isValidPsfFile,
  getPsfFontInfo,
} from "@/tools/character-editor/lib/import/psfImport";

type WizardStep = 1 | 2 | 3;

const STEP_LABELS = ["Upload", "Configure", "Metadata"];

const ANCHOR_OPTIONS: Array<{ value: PsfImportOptions["anchor"]; label: string }> = [
  { value: "top-left", label: "Top Left" },
  { value: "top-center", label: "Top Center" },
  { value: "top-right", label: "Top Right" },
  { value: "middle-left", label: "Middle Left" },
  { value: "middle-center", label: "Center" },
  { value: "middle-right", label: "Middle Right" },
  { value: "bottom-left", label: "Bottom Left" },
  { value: "bottom-center", label: "Bottom Center" },
  { value: "bottom-right", label: "Bottom Right" },
];

/**
 * PSF font import view - Import characters from Linux PSF font files
 */
export function Page() {
  const router = useRouter();
  const { save } = useCharacterLibrary();
  const { buildEditorReturnParams } = useEditorReturn();
  const editorParams = buildEditorReturnParams();
  const importHubUrl = editorParams
    ? `/tools/character-rom-editor/import?${editorParams}`
    : "/tools/character-rom-editor/import";

  // Current step
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: File state
  const [file, setFile] = useState<File | null>(null);
  const [font, setFont] = useState<PsfFont | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 2: Import options
  const [options, setOptions] = useState<PsfImportOptions>(getDefaultPsfImportOptions());

  // Step 3: Metadata state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [system, setSystem] = useState("");
  const [chip, setChip] = useState("");
  const [locale, setLocale] = useState("");
  const [source, setSource] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  // Saving state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Parse result
  const parseResult = useMemo(() => {
    if (!font) return null;
    return psfToCharacters(font, options);
  }, [font, options]);

  // Font info
  const fontInfo = useMemo(() => {
    if (!font) return null;
    return getPsfFontInfo(font);
  }, [font]);

  // Step validation
  const canProceedStep1 = font !== null && !loading;
  const canProceedStep2 = parseResult && parseResult.characters.length > 0;
  const canProceedStep3 = name.trim().length > 0;
  const canSave = canProceedStep1 && canProceedStep2 && canProceedStep3;

  // Handle file selection
  const handleFileSelect = useCallback(async (selectedFile: File) => {
    if (!isValidPsfFile(selectedFile)) {
      setError("Please select a valid PSF font file (.psf or .psfu)");
      return;
    }

    setFile(selectedFile);
    setLoading(true);
    setError(null);

    try {
      const buffer = await selectedFile.arrayBuffer();
      const parsedFont = parsePsfFont(buffer);

      if (parsedFont.glyphs.length === 0) {
        throw new Error("No glyphs found in PSF file");
      }

      setFont(parsedFont);

      // Update options with font dimensions
      setOptions((prev) => ({
        ...prev,
        targetWidth: parsedFont.header.width,
        targetHeight: parsedFont.header.height,
        endGlyph: Math.min(parsedFont.header.glyphCount - 1, 255),
      }));

      // Set default name from filename
      setName(selectedFile.name.replace(/\.(psf|psfu)$/i, ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to parse PSF file");
      setFont(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Handle drag and drop
  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) {
        handleFileSelect(droppedFile);
      }
    },
    [handleFileSelect],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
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

  const handleSave = useCallback(
    async (openEditor: boolean = false) => {
      if (!parseResult || !name.trim()) {
        setSaveError("Please provide a name for the character set");
        return;
      }

      try {
        setSaving(true);
        setSaveError(null);

        const now = Date.now();
        const id = generateId();

        const characterSet = {
          metadata: {
            id,
            name: name.trim(),
            description: description.trim(),
            source: source.trim() || "yourself",
            manufacturer: manufacturer.trim(),
            system: system.trim(),
            chip: chip.trim(),
            locale: locale.trim(),
            tags,
            createdAt: now,
            updatedAt: now,
            isBuiltIn: false,
            origin: "font" as const,
          },
          config: parseResult.config,
          characters: parseResult.characters,
        };

        await save(characterSet);

        if (openEditor) {
          router.push(`/tools/character-rom-editor/edit?id=${id}`);
        } else {
          router.push("/tools/character-rom-editor");
        }
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : "Failed to save character set");
      } finally {
        setSaving(false);
      }
    },
    [parseResult, name, description, source, manufacturer, system, chip, locale, tags, save, router],
  );

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container size="default">
          {/* Page header */}
          <div className="mb-6">
            <Link
              href={importHubUrl}
              className="text-xs text-gray-500 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Import
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">Import PSF Font</NeonText>
            </h1>
            <p className="text-sm text-gray-400 mt-1">Import characters from Linux PC Screen Font files</p>
          </div>

          {/* Step indicator */}
          <ImportStepIndicator currentStep={step} totalSteps={3} labels={STEP_LABELS} />

          <div className="mt-6 grid lg:grid-cols-2 gap-6">
            {/* Left column: Step content */}
            <div className="bg-retro-navy/50 border border-retro-grid/50 rounded-lg p-6">
              {/* Step 1: Upload */}
              {step === 1 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-medium text-white">Select PSF File</h2>

                  <div
                    className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                      loading
                        ? "border-retro-cyan/50 bg-retro-cyan/5"
                        : "border-retro-grid/50 hover:border-retro-cyan/50"
                    }`}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                  >
                    <input
                      type="file"
                      accept=".psf,.psfu"
                      onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                      className="hidden"
                      id="psf-file-input"
                    />

                    {loading ? (
                      <div className="text-retro-cyan">
                        <svg className="w-8 h-8 mx-auto mb-2 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        <p>Parsing font...</p>
                      </div>
                    ) : file && font ? (
                      <div className="text-retro-pink">
                        <svg className="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <p className="font-medium">{file.name}</p>
                        <p className="text-sm text-gray-400 mt-1">
                          PSF{font.header.version}, {font.header.glyphCount} glyphs, {font.header.width}x
                          {font.header.height} pixels
                        </p>
                        <label
                          htmlFor="psf-file-input"
                          className="text-xs text-retro-cyan hover:text-retro-pink cursor-pointer mt-2 inline-block"
                        >
                          Choose different file
                        </label>
                      </div>
                    ) : (
                      <label htmlFor="psf-file-input" className="cursor-pointer block">
                        <svg
                          className="w-12 h-12 mx-auto mb-3 text-gray-500"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                          />
                        </svg>
                        <p className="text-gray-400">Drag and drop a PSF file here, or click to browse</p>
                        <p className="text-xs text-gray-500 mt-2">Supports .psf and .psfu files</p>
                      </label>
                    )}
                  </div>

                  {error && (
                    <div className="text-red-400 text-sm p-3 bg-red-500/10 border border-red-500/30 rounded">
                      {error}
                    </div>
                  )}
                </div>
              )}

              {/* Step 2: Configure */}
              {step === 2 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-medium text-white">Configure Import</h2>

                  {/* Target dimensions */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Target Width</label>
                      <input
                        type="number"
                        min={1}
                        max={16}
                        value={options.targetWidth}
                        onChange={(e) =>
                          setOptions((prev) => ({
                            ...prev,
                            targetWidth: Math.max(1, Math.min(16, parseInt(e.target.value) || 1)),
                          }))
                        }
                        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Target Height</label>
                      <input
                        type="number"
                        min={1}
                        max={16}
                        value={options.targetHeight}
                        onChange={(e) =>
                          setOptions((prev) => ({
                            ...prev,
                            targetHeight: Math.max(1, Math.min(16, parseInt(e.target.value) || 1)),
                          }))
                        }
                        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
                      />
                    </div>
                  </div>

                  {fontInfo && <p className="text-xs text-gray-500">Original dimensions: {fontInfo.dimensions}</p>}

                  {/* Glyph range */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Start Glyph</label>
                      <input
                        type="number"
                        min={0}
                        max={options.endGlyph}
                        value={options.startGlyph}
                        onChange={(e) =>
                          setOptions((prev) => ({
                            ...prev,
                            startGlyph: Math.max(0, Math.min(prev.endGlyph, parseInt(e.target.value) || 0)),
                          }))
                        }
                        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">End Glyph</label>
                      <input
                        type="number"
                        min={options.startGlyph}
                        max={font ? font.header.glyphCount - 1 : 255}
                        value={options.endGlyph}
                        onChange={(e) =>
                          setOptions((prev) => ({
                            ...prev,
                            endGlyph: Math.max(
                              prev.startGlyph,
                              Math.min(font ? font.header.glyphCount - 1 : 255, parseInt(e.target.value) || 255),
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
                      />
                    </div>
                  </div>

                  {font && (
                    <p className="text-xs text-gray-500">
                      Font contains {font.header.glyphCount} glyphs (0-{font.header.glyphCount - 1})
                    </p>
                  )}

                  {/* Anchor selection for resizing */}
                  {font &&
                    (options.targetWidth !== font.header.width || options.targetHeight !== font.header.height) && (
                      <div>
                        <label className="block text-xs text-gray-400 mb-2">Anchor Point (for resize)</label>
                        <div className="grid grid-cols-3 gap-1">
                          {ANCHOR_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              onClick={() => setOptions((prev) => ({ ...prev, anchor: opt.value }))}
                              className={`px-2 py-1 text-xs rounded border transition-colors ${
                                options.anchor === opt.value
                                  ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                                  : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {parseResult && (
                    <p className="text-sm text-gray-400">{parseResult.importedCount} characters will be imported</p>
                  )}
                </div>
              )}

              {/* Step 3: Metadata */}
              {step === 3 && (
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
              )}

              {saveError && (
                <div className="mt-4 text-red-400 text-sm p-3 bg-red-500/10 border border-red-500/30 rounded">
                  {saveError}
                </div>
              )}

              {/* Navigation */}
              <div className="flex justify-between mt-6 pt-4 border-t border-retro-grid/30">
                <Button
                  variant="ghost"
                  onClick={handleBack}
                  disabled={step === 1}
                  className={step === 1 ? "invisible" : ""}
                >
                  Back
                </Button>

                {step < 3 ? (
                  <Button
                    variant="cyan"
                    onClick={handleNext}
                    disabled={step === 1 ? !canProceedStep1 : !canProceedStep2}
                  >
                    Next
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => handleSave(false)} disabled={!canSave || saving}>
                      {saving ? "Saving..." : "Save"}
                    </Button>
                    <Button variant="cyan" onClick={() => handleSave(true)} disabled={!canSave || saving}>
                      {saving ? "Saving..." : "Save & Edit"}
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Preview */}
            <div className="bg-retro-navy/50 border border-retro-grid/50 rounded-lg p-6">
              <h2 className="text-lg font-medium text-white mb-4">Preview</h2>

              {parseResult && parseResult.characters.length > 0 ? (
                <div className="bg-black/50 rounded-lg p-4 overflow-auto max-h-[500px]">
                  <CharacterPreview
                    characters={parseResult.characters}
                    config={parseResult.config}
                    maxCharacters={256}
                    maxWidth={500}
                    maxHeight={400}
                    scale={2}
                    foregroundColor="#00f5ff"
                    backgroundColor="#0a0a1a"
                    showCharacterBorders
                    characterBorderColor="rgba(42, 42, 94, 0.5)"
                  />
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-gray-500">
                  {loading ? "Parsing font..." : "Upload a PSF file to preview characters"}
                </div>
              )}

              {fontInfo && (
                <div className="mt-4 text-xs text-gray-500 space-y-1">
                  <p>PSF Version: {fontInfo.version}</p>
                  <p>Dimensions: {fontInfo.dimensions}</p>
                  <p>Glyphs: {fontInfo.glyphCount}</p>
                  <p>Unicode table: {fontInfo.hasUnicode ? "Yes" : "No"}</p>
                </div>
              )}
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
