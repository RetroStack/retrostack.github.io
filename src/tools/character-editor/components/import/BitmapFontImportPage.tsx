/**
 * Bitmap Font Import Page
 *
 * The wizard for a bitmap font file: choose the file, configure how its glyphs
 * become characters, describe the set, save. The BDF and PSF importers were
 * two copies of this page that differed in their strings, in the fields of
 * the Configure step and in what they say of the font once it is read. Those
 * are what a format supplies; the rest is here once.
 *
 * @module tools/character-editor/components/import/BitmapFontImportPage
 */
"use client";

import { useState, useCallback, useMemo, type Dispatch, type ReactNode, type SetStateAction } from "react";
import Link from "next/link";
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Container } from "@/core/components/Container";
import { Button } from "@/core/components/Button";
import { NeonText } from "@/core/components/NeonText";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { ImportStepIndicator } from "@/core/components/wizard/ImportStepIndicator";
import { FileDropZone } from "@/core/components/FileDropZone";
import { MetadataStep } from "@/tools/character-editor/components/import/MetadataStep";
import { useImportWizardState, type UseImportWizardStateResult } from "@/tools/character-editor/hooks/useImportWizardState";
import { errorMessage } from "@/core/lib/errors";
import { createDefaultConfig, type Character, type CharacterSetConfig } from "@/tools/character-editor/lib/types";

const STEP_LABELS = ["Upload", "Configure", "Metadata"];

/** What a format makes of a font and its options: the characters, in their configuration. */
export interface BitmapFontParseResult {
  characters: Character[];
  config: CharacterSetConfig;
}

/** What the page hands a format's agent tools: the library's save and name check, and the way to another page. */
export interface BitmapFontAgentDeps {
  save: UseImportWizardStateResult["save"];
  nameExists: UseImportWizardStateResult["nameExists"];
  push: (href: string) => void;
}

/** One bitmap font format, as the import page needs to know it. */
export interface BitmapFontFormat<TFont, TOptions, TResult extends BitmapFontParseResult> {
  /** The format's short name, as the page's headings use it: "BDF" */
  label: string;
  /** The line under the page's title */
  description: string;
  /** The file picker's `accept` */
  accept: string;
  /** The small print under the drop zone's invitation: "Supports .bdf files" */
  supports: string;
  /** What is said of a file that is not of this format */
  refused: string;
  isValid: (file: File) => boolean;
  /** Read the file: the font, the options it suggests, and a name for the set */
  read: (file: File) => Promise<{ font: TFont; options: Partial<TOptions>; name: string }>;
  defaultOptions: () => TOptions;
  toCharacters: (font: TFont, options: TOptions) => TResult;
  /** One line about a font that has been read, under its file name */
  summary: (font: TFont) => ReactNode;
  /** The fields of the Configure step */
  renderOptions: (props: { font: TFont | null; options: TOptions; setOptions: Dispatch<SetStateAction<TOptions>> }) => ReactNode;
  /** What the Configure step says of the result, under its fields */
  resultLine: (result: TResult) => ReactNode;
  /** The lines about the font under the preview */
  renderDetails: (font: TFont) => ReactNode;
  /** Registers the format's agent tools. A hook: called on every render of the page. */
  useAgent: (deps: BitmapFontAgentDeps) => void;
}

/**
 * Bitmap font import view - Import characters from a font file of the given format
 */
export function BitmapFontImportPage<TFont, TOptions, TResult extends BitmapFontParseResult>({
  format,
}: {
  format: BitmapFontFormat<TFont, TOptions, TResult>;
}) {
  // The wizard's steps, the set's details and the save, as every import page has them.
  const {
    step,
    handleNext,
    handleBack,
    metadata: { name, description, manufacturer, system, chip, locale, source, tags },
    setName,
    setDescription,
    setManufacturer,
    setSystem,
    setChip,
    setLocale,
    setSource,
    setTags,
    saving,
    saveError,
    handleSave: saveSet,
    importHubUrl,
    isMetadataValid,
    save,
    nameExists,
    router,
  } = useImportWizardState({ origin: "font" });

  // The format's agent tools; a hook, so that each format keeps its own typed bindings.
  format.useAgent({ save, nameExists, push: router.push });

  // Step 1: File state
  const [file, setFile] = useState<File | null>(null);
  const [font, setFont] = useState<TFont | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 2: Import options
  const [options, setOptions] = useState<TOptions>(format.defaultOptions);

  // Parse result
  const parseResult = useMemo(() => {
    if (!font) return null;
    return format.toCharacters(font, options);
  }, [format, font, options]);

  // Step validation
  const canProceedStep1 = font !== null && !loading;
  const canProceedStep2 = parseResult && parseResult.characters.length > 0;
  const canProceedStep3 = isMetadataValid;
  const canSave = canProceedStep1 && canProceedStep2 && canProceedStep3;

  // Handle file selection
  const handleFileSelect = useCallback(async (selectedFile: File) => {
    if (!format.isValid(selectedFile)) {
      setError(format.refused);
      return;
    }

    setFile(selectedFile);
    setLoading(true);
    setError(null);

    try {
      const read = await format.read(selectedFile);
      setFont(read.font);
      // Start from what the font says of itself: its cell size and its range.
      setOptions((prev) => ({ ...prev, ...read.options }));
      setName(read.name);
    } catch (e) {
      setError(errorMessage(e, `Failed to parse ${format.label} file`));
      setFont(null);
    } finally {
      setLoading(false);
    }
  }, [format, setName]);

  // Save is offered only once there are characters to save; the hook checks
  // the name and the characters again, and says which of the two is missing.
  const handleSave = (openEditor: boolean = false) => saveSet(parseResult?.characters ?? [], parseResult?.config ?? createDefaultConfig(), openEditor);

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container size="default">
          {/* Page header */}
          <div className="mb-6">
            <Link
              href={importHubUrl}
              className="text-xs text-gray-400 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Import
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">Import {format.label} Font</NeonText>
            </h1>
            <p className="text-sm text-gray-400 mt-1">{format.description}</p>
          </div>

          {/* Step indicator */}
          <ImportStepIndicator currentStep={step} totalSteps={3} labels={STEP_LABELS} />

          <div className="mt-6 grid lg:grid-cols-2 gap-6">
            {/* Left column: Step content */}
            <div className="bg-retro-navy/50 border border-retro-grid/50 rounded-lg p-6">
              {/* Step 1: Upload */}
              {step === 1 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-medium text-white">Select {format.label} File</h2>

                  <FileDropZone
                    onFiles={(files) => handleFileSelect(files[0])}
                    accept={format.accept}
                    ariaLabel={`Drop a ${format.label} file or click to browse`}
                    className={(isDragging) =>
                      `border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                        isDragging
                          ? "border-retro-cyan bg-retro-cyan/10"
                          : loading
                            ? "border-retro-cyan/50 bg-retro-cyan/5"
                            : "border-retro-grid/50 hover:border-retro-cyan/50"
                      }`
                    }
                  >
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
                        <p className="text-sm text-gray-400 mt-1">{format.summary(font)}</p>
                        <span className="text-xs text-retro-cyan hover:text-retro-pink cursor-pointer mt-2 inline-block">
                          Choose different file
                        </span>
                      </div>
                    ) : (
                      <div>
                        <svg
                          className="w-12 h-12 mx-auto mb-3 text-gray-400"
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
                        <p className="text-gray-400">Drag and drop a {format.label} file here, or click to browse</p>
                        <p className="text-xs text-gray-400 mt-2">{format.supports}</p>
                      </div>
                    )}
                  </FileDropZone>

                  {error && (
                    <div role="alert" className="text-red-400 text-sm p-3 bg-red-500/10 border border-red-500/30 rounded">
                      {error}
                    </div>
                  )}
                </div>
              )}

              {/* Step 2: Configure */}
              {step === 2 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-medium text-white">Configure Import</h2>

                  {format.renderOptions({ font, options, setOptions })}

                  {parseResult && <p className="text-sm text-gray-400">{format.resultLine(parseResult)}</p>}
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
                <div role="alert" className="mt-4 text-red-400 text-sm p-3 bg-red-500/10 border border-red-500/30 rounded">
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
                <div className="h-64 flex items-center justify-center text-gray-400">
                  {loading ? "Parsing font..." : `Upload a ${format.label} file to preview characters`}
                </div>
              )}

              {font && <div className="mt-4 text-xs text-gray-400 space-y-1">{format.renderDetails(font)}</div>}
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
