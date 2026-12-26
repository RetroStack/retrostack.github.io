"use client";

import { cellsSkipped } from "@/tools/character-editor/lib/messages";
import { formatCount } from "@/core/lib/utils/formatting";
import { useState, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/core/components/Button";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { FileDropZone } from "@/core/components/FileDropZone";
import { MetadataStep } from "@/tools/character-editor/components/import/MetadataStep";
import { useMeasuredElement } from "@/core/hooks/useResizeObserver";
import { ImageImportOptions, getDefaultImageImportOptions, parseImageToCharacters, suggestCharacterSizes, getSupportedImageExtensions, MAX_IMAGE_CHARACTERS } from "@/tools/character-editor/lib/import/imageImport";
import { CharacterSetConfig, Character } from "@/tools/character-editor/lib/types";
import { useImportWizardState } from "@/tools/character-editor/hooks/useImportWizardState";
import { useImportAgentTools } from "./useImportAgentTools";
import { useImagePicker } from "./useImagePicker";
import { ImageCellSettings } from "@/tools/character-editor/views/import/image/components/ImageCellSettings";
import { ImageLayoutSettings } from "@/tools/character-editor/views/import/image/components/ImageLayoutSettings";
import { SourceImagePreview } from "@/tools/character-editor/views/import/image/components/SourceImagePreview";
import { previewFit, rotatedPreview as rotatedPreviewOf } from "@/tools/character-editor/lib/import/imagePreview";
import { imageConfig, imageFileProblem, readImageFile } from "@/tools/character-editor/lib/import/importFiles";
import { errorMessage } from "@/core/lib/errors";
import { ImportWizardLayout } from "@/tools/character-editor/components/import/ImportWizardLayout";
import { ErrorIcon } from "@/core/components/icons/StatusIcons";

const STEP_LABELS = ["Configure", "Metadata", "Save"];

/**
 * Image import view - Extract characters from PNG/image files
 */
export function Page() {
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
  } = useImportWizardState({ origin: "image" });
  // The preview is drawn only once there is something to show, so its element comes after the page mounts.
  const { ref: previewContainerRef, size: previewSize } = useMeasuredElement<HTMLDivElement>();

  useImportAgentTools({ save, nameExists, push: router.push });

  // Step 1: File state
  const [file, setFile] = useState<File | null>(null);
  const [imageData, setImageData] = useState<ImageData | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // The object URL the chosen file is shown through holds the file. It is let go when
  // another takes its place and when the page goes; it was made and never let go.
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Import options
  const [options, setOptions] = useState<ImageImportOptions>(getDefaultImageImportOptions());
  /** True when the settings below came from the file rather than the pickers. */
  const [detectedFromFile, setDetectedFromFile] = useState(false);

  // Grid line offset for alignment visualization (independent of character extraction offset)
  const [gridLineOffsetX, setGridLineOffsetX] = useState(0);
  const [gridLineOffsetY, setGridLineOffsetY] = useState(0);

  // Picking a setting off the source image: what a click settles goes to the options, or to the alignment lines.
  const applyPicked = useCallback((picked: Partial<ImageImportOptions>) => {
    setOptions((prev) => ({ ...prev, ...picked }));
  }, []);
  const moveGridLines = useCallback((point: { x: number; y: number }) => {
    setGridLineOffsetX(point.x);
    setGridLineOffsetY(point.y);
  }, []);
  const { picker, startPicker, cancelPicker, handleImageClick } = useImagePicker({
    onOptions: applyPicked,
    onGridLineOffset: moveGridLines,
  });

  // Parse result
  const parseResult = useMemo(() => {
    if (!imageData) return null;
    return parseImageToCharacters(imageData, options);
  }, [imageData, options]);

  // The sizes this sheet could be cut into, for one that does not say how it was drawn.
  const suggestedSizes = useMemo(
    () => (parseResult && !detectedFromFile ? suggestCharacterSizes(parseResult, options) : []),
    [parseResult, detectedFromFile, options],
  );

  // The source image as it is shown: turned as the options say
  const rotatedPreview = useMemo(
    () => rotatedPreviewOf(imageData, options.rotation, previewUrl),
    [imageData, options.rotation, previewUrl],
  );

  // Characters from parse result
  const characters: Character[] = parseResult?.characters || [];

  // Config derived from options
  const config: CharacterSetConfig = useMemo(
    () => imageConfig({ charWidth: options.charWidth, charHeight: options.charHeight }),
    [options.charWidth, options.charHeight],
  );

  // The scale the parsed characters are previewed at, and the room they have
  const previewDimensions = useMemo(
    () => previewFit(previewSize, parseResult, options.charWidth, options.charHeight),
    [previewSize, parseResult, options.charWidth, options.charHeight],
  );

  // Step validation
  const canProceedStep1 = imageData && parseResult && parseResult.characters.length > 0;
  const canProceedStep2 = isMetadataValid;
  const canSave = canProceedStep1 && canProceedStep2;

  // Handle file selection
  const handleFileSelect = useCallback(async (selectedFile: File) => {
    setError(null);

    const problem = imageFileProblem(selectedFile);
    if (problem) {
      setError(problem);
      return;
    }

    setFile(selectedFile);
    setLoading(true);

    try {
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);

      const { imageData: data, fromExport, name: baseName } = await readImageFile(selectedFile);
      setImageData(data);

      // A PNG this tool exported carries the grid it was drawn with, so the
      // round trip needs no settings. Anything else returns null and keeps the
      // manual pickers, which is the only way to read a sheet from elsewhere:
      // the sizes its dimensions allow are offered beside them, and none is applied.
      if (fromExport) {
        setOptions(fromExport);
        setDetectedFromFile(true);
      } else {
        setDetectedFromFile(false);
      }

      setName(baseName);
    } catch (e) {
      // Nothing to show of a file that could not be read.
      setPreviewUrl(null);
      setError(errorMessage(e, "Failed to load image"));
    } finally {
      setLoading(false);
    }
  }, [setName]);

  // Update option handlers
  const updateOption = useCallback(<K extends keyof ImageImportOptions>(key: K, value: ImageImportOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Save is offered only once there are characters to save; the hook checks
  // the name and the characters again, and says which of the two is missing.
  const handleSave = (openEditor: boolean = false) => saveSet(parseResult?.characters ?? [], config, openEditor);

  return (
    <ImportWizardLayout
      title="Import from Image"
      currentStep={step}
      stepLabels={STEP_LABELS}
      backUrl={importHubUrl}
      maxContentWidth="max-w-4xl"
    >
      {/* Step 1: Configure */}
      {step === 1 && (
        <div className="space-y-6">
          {!imageData ? (
            /* File upload */
            <div className="space-y-4">
              <div className="text-center mb-6">
                <h2 className="text-lg font-medium text-gray-200 mb-2">Upload Image</h2>
                <p className="text-sm text-gray-400">Select an image with a character grid</p>
              </div>

              <FileDropZone
                onFiles={(files) => handleFileSelect(files[0])}
                accept="image/*"
                ariaLabel="Drop an image or click to browse"
                className={(isDragging) => `
                        flex flex-col items-center justify-center p-12
                        border-2 border-dashed rounded-lg cursor-pointer
                        transition-colors
                        ${loading ? "pointer-events-none opacity-50" : ""}
                        ${
                          isDragging
                            ? "border-retro-pink bg-retro-pink/10"
                            : "border-retro-grid/50 hover:border-retro-pink/50 bg-retro-navy/30"
                        }
                      `}
              >
                {loading ? (
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-2 border-retro-pink border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-gray-400">Loading image...</span>
                  </div>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-retro-pink/20 flex items-center justify-center mb-4">
                      <svg
                        className="w-8 h-8 text-retro-pink"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                    <p className="text-sm text-gray-300 mb-1">Drag and drop an image here</p>
                    <p className="text-xs text-gray-400 mb-3">or click to browse</p>
                    <p className="text-[10px] text-gray-600">Supports: {getSupportedImageExtensions()}</p>
                  </>
                )}
              </FileDropZone>

              {error && (
                <div role="alert" className="flex items-center gap-2 text-sm text-red-400">
                  <ErrorIcon strokeWidth={2} className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="text-xs text-gray-400 space-y-1">
                <p>
                  <strong>Tip:</strong> For best results, use a monochrome image with characters arranged in a
                  grid.
                </p>
                <p>The importer suggests common character sizes that fit the image, like 8x8 and 8x16. The choice is yours.</p>
              </div>
            </div>
          ) : (
            /* Configuration and preview */
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Left: Settings */}
              <div className="space-y-4 lg:w-80 lg:flex-shrink-0">
                {/*
                  Say when the settings came from the file.

                  Otherwise a correctly-detected import is
                  indistinguishable from a lucky one, and someone who
                  changes a value has no way to know they have just undone
                  the geometry the export recorded.
                */}
                {detectedFromFile && (
                  <div className="card-retro p-3 border-retro-cyan/40 text-xs text-retro-cyan">
                    Grid read from this PNG&apos;s own export settings. Adjust below only if
                    the preview looks wrong.
                  </div>
                )}

                {/* Settings */}
                <div className="card-retro p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-gray-300">Grid Settings</h3>
                    <button
                      onClick={() => {
                        setFile(null);
                        setImageData(null);
                        setPreviewUrl(null);
                      }}
                      className="text-xs text-retro-cyan hover:text-retro-pink"
                    >
                      Change Image
                    </button>
                  </div>
                  {/* Which sheet these settings are of: once it was chosen the page no longer said. */}
                  {file && (
                    <p className="text-xs text-gray-400 truncate" title={file.name}>
                      {file.name}
                    </p>
                  )}

                  <ImageLayoutSettings
                    options={options}
                    updateOption={updateOption}
                    gridLineOffsetX={gridLineOffsetX}
                    gridLineOffsetY={gridLineOffsetY}
                    setGridLineOffsetX={setGridLineOffsetX}
                    setGridLineOffsetY={setGridLineOffsetY}
                    picker={picker}
                    startPicker={startPicker}
                    cancelPicker={cancelPicker}
                    suggestedSizes={suggestedSizes}
                  />

                  <div className="border-t border-retro-grid/30" />

                  <ImageCellSettings
                    options={options}
                    updateOption={updateOption}
                    picker={picker}
                    startPicker={startPicker}
                    cancelPicker={cancelPicker}
                  />
                </div>
              </div>

              {/* Right: Source image and Character preview */}
              <div className="flex flex-col min-h-0 flex-1 gap-4">
                {/* Source Image Preview */}
                {previewUrl && (
                  <SourceImagePreview
                    rotatedPreview={rotatedPreview}
                    parseResult={parseResult}
                    options={options}
                    gridLineOffsetX={gridLineOffsetX}
                    gridLineOffsetY={gridLineOffsetY}
                    picker={picker}
                    handleImageClick={handleImageClick}
                  />
                )}

                {/* Character Preview */}
                <div className="card-retro p-3 flex flex-col flex-1 min-h-[300px] lg:min-h-[400px]">
                  <div className="flex items-center justify-between mb-2 flex-shrink-0">
                    <span className="text-xs font-medium text-gray-400">
                      Preview ({formatCount(parseResult?.characters.length || 0, "character")})
                    </span>
                    {parseResult && (
                      <span className="text-xs text-gray-400">
                        {parseResult.columns} x {parseResult.rows} grid
                        {previewDimensions.scale > 1 && ` - ${previewDimensions.scale}x`}
                      </span>
                    )}
                  </div>

                  {parseResult && parseResult.characters.length > 0 ? (
                    <div
                      ref={previewContainerRef}
                      className="bg-black/50 rounded p-2 flex-1 overflow-auto flex items-start justify-center"
                    >
                      <CharacterPreview
                        characters={parseResult.characters}
                        config={config}
                        maxCharacters={512}
                        maxWidth={previewDimensions.maxWidth}
                        maxHeight={previewDimensions.maxHeight}
                        scale={previewDimensions.scale}
                        forceColumns={parseResult.columns}
                        showCharacterBorders
                        characterBorderColor="rgba(236, 72, 153, 0.4)"
                      />
                    </div>
                  ) : (
                    <div
                      ref={previewContainerRef}
                      className="flex-1 flex items-center justify-center text-center text-gray-400"
                    >
                      <p className="text-sm">No characters detected</p>
                    </div>
                  )}
                </div>

                {parseResult && parseResult.characters.length > 0 && (
                  <div className="text-xs text-gray-400 space-y-1 flex-shrink-0">
                    <p>
                      Characters will be imported at {options.charWidth}x{options.charHeight} pixels.
                    </p>
                    <p>Adjust threshold if characters appear too light or too dark.</p>
                    {/* Only the importer's own limit: a sheet that says how many it holds has the rest as padding. */}
                    {parseResult.skippedCells > 0 && options.maxCharacters === MAX_IMAGE_CHARACTERS && (
                      <p role="status" className="text-retro-amber-text">
                        {cellsSkipped(parseResult.skippedCells, MAX_IMAGE_CHARACTERS)}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-end pt-4">
            <Button onClick={handleNext} disabled={!canProceedStep1} variant="pink">
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Metadata */}
      {step === 2 && (
        <div className="space-y-6 max-w-2xl mx-auto">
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
            <Button onClick={handleNext} disabled={!canProceedStep2} variant="pink">
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Preview and Save */}
      {step === 3 && (
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="text-center mb-6">
            <h2 className="text-lg font-medium text-gray-200 mb-2">Review & Save</h2>
            <p className="text-sm text-gray-400">Review your character set and save to library</p>
          </div>

          {/* Summary */}
          <div className="card-retro p-4 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-400">Name:</span>
                <span className="ml-2 text-gray-200">{name}</span>
              </div>
              <div>
                <span className="text-gray-400">Characters:</span>
                <span className="ml-2 text-gray-200">{characters.length}</span>
              </div>
              <div>
                <span className="text-gray-400">Dimensions:</span>
                <span className="ml-2 text-gray-200">
                  {config.width}x{config.height}
                </span>
              </div>
              {description && (
                <div className="col-span-2">
                  <span className="text-gray-400">Description:</span>
                  <span className="ml-2 text-gray-200">{description}</span>
                </div>
              )}
            </div>
          </div>

          {/* Preview */}
          <div className="card-retro p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-gray-300">Preview</span>
              <span className="text-xs text-gray-400">
                {config.width}x{config.height} - {formatCount(characters.length, "character")}
              </span>
            </div>

            <div className="bg-black/50 rounded-lg p-4">
              <CharacterPreview
                characters={characters}
                config={config}
                maxCharacters={256}
                maxWidth={600}
                maxHeight={400}
                scale={2}
              />
            </div>
          </div>

          {/* Error message */}
          {saveError && (
            <div role="alert" className="text-sm text-red-400 text-center">
              {saveError}
            </div>
          )}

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
    </ImportWizardLayout>
  );
}
