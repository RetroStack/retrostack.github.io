"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { useState, useCallback, useMemo, useId } from "react";
import { Button } from "@/core/components/Button";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { ImportWizardLayout } from "@/tools/character-editor/components/import/ImportWizardLayout";
import { MetadataStep } from "@/tools/character-editor/components/import/MetadataStep";
import { DimensionPresetSelector } from "@/tools/character-editor/components/selectors/DimensionPresetSelector";
import { PaddingDirectionSelector } from "@/tools/character-editor/components/selectors/PaddingDirectionSelector";
import { BitDirectionSelector } from "@/tools/character-editor/components/selectors/BitDirectionSelector";
import { ByteOrderSelector } from "@/tools/character-editor/components/selectors/ByteOrderSelector";
import { useImportWizardState } from "@/tools/character-editor/hooks/useImportWizardState";
import { useImportAgentTools } from "./useImportAgentTools";
import { useMeasuredElement } from "@/core/hooks/useResizeObserver";
import {
  TextImportOptions,
  getDefaultTextImportOptions,
  parseTextToCharacters,
  getParseResultSummary,
} from "@/tools/character-editor/lib/import/textImport";
import { CharacterSetConfig, Character } from "@/tools/character-editor/lib/types";
import { FileWithLinesIcon } from "@/core/components/icons/FileIcons";

const STEP_LABELS = ["Configure", "Metadata", "Save"];

/**
 * Text import view - Import characters from pasted byte data
 */
export function Page() {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const {
    step,
    handleNext,
    handleBack,
    metadata,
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
    handleSave,
    importHubUrl,
    isMetadataValid,
    save,
    nameExists,
    router,
  } = useImportWizardState({
    origin: "text",
    initialName: "Imported Character Set",
  });

  useImportAgentTools({ save, nameExists, push: router.push });

  // The preview is drawn only once there is something to show, so its element comes after the page mounts.
  const { ref: previewContainerRef, size: previewSize } = useMeasuredElement<HTMLDivElement>();

  // Step 1: Text input state
  const [textInput, setTextInput] = useState("");

  // Import options
  const [options, setOptions] = useState<TextImportOptions>(getDefaultTextImportOptions());

  // Parse result
  const parseResult = useMemo(() => {
    if (!textInput.trim()) return null;
    return parseTextToCharacters(textInput, options);
  }, [textInput, options]);

  // Characters from parse result
  const characters: Character[] = parseResult?.characters || [];

  // Config from parse result or options
  const config: CharacterSetConfig = parseResult?.config || {
    width: options.charWidth,
    height: options.charHeight,
    padding: options.padding,
    bitDirection: options.bitDirection,
    byteOrder: options.byteOrder,
  };

  // Calculate responsive preview dimensions
  const previewDimensions = useMemo(() => {
    const containerWidth = previewSize.width || 400;
    const containerHeight = previewSize.height || 500;

    if (!parseResult || parseResult.characters.length === 0) {
      return { scale: 2, maxWidth: containerWidth - 16, maxHeight: containerHeight - 16 };
    }

    const cols = 16;
    const rows = Math.ceil(parseResult.characters.length / cols);
    const gridWidth = cols * options.charWidth;
    const gridHeight = rows * options.charHeight;

    const availableWidth = containerWidth - 16;
    const availableHeight = containerHeight - 16;

    const scaleX = availableWidth / gridWidth;
    const scaleY = availableHeight / gridHeight;

    const optimalScale = Math.max(1, Math.min(4, Math.floor(Math.min(scaleX, scaleY))));

    return {
      scale: optimalScale,
      maxWidth: availableWidth,
      maxHeight: availableHeight,
    };
  }, [previewSize, parseResult, options.charWidth, options.charHeight]);

  // Step validation
  const hasText = textInput.trim().length > 0;
  const hasCharacters = parseResult && parseResult.characters.length > 0;
  const canProceedStep1 = hasCharacters;
  const canSave = canProceedStep1 && isMetadataValid;

  // Update option handlers
  const updateOption = useCallback(<K extends keyof TextImportOptions>(key: K, value: TextImportOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Save handler that uses the hook's handleSave with parsed data
  const onSave = useCallback(
    (openEditor: boolean) => {
      if (!parseResult) return;
      handleSave(parseResult.characters, parseResult.config, openEditor);
    },
    [parseResult, handleSave],
  );

  return (
    <ImportWizardLayout
      title="Import from Code"
      currentStep={step}
      stepLabels={STEP_LABELS}
      backUrl={importHubUrl}
      maxContentWidth="max-w-4xl"
    >
      {/* Step 1: Configure */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="text-center mb-6">
            <h2 className="text-lg font-medium text-gray-200 mb-2">Paste Byte Data</h2>
            <p className="text-sm text-gray-400">Paste byte arrays from C, JavaScript, or Assembly code</p>
          </div>

          <div className="flex flex-col lg:flex-row gap-6">
            {/* Left: Text input and settings */}
            <div className="space-y-4 lg:w-80 lg:flex-shrink-0">
              {/* Text input */}
              <div className="card-retro p-4 space-y-3">
                <label htmlFor={`${fieldId}-paste-byte-data`} className="block text-sm font-medium text-gray-300">Paste Byte Data</label>
                <textarea
                  id={`${fieldId}-paste-byte-data`}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={`Paste byte values here...

Examples:
  0x00, 0x18, 0x24, 0x42, 0xFF
  { 0x00, 0x18, 0x24, 0x42 }
  $00, $18, $24, $FF
  0, 24, 36, 66, 255`}
                  className="w-full h-40 px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono placeholder:text-gray-600 focus:outline-none focus:border-retro-violet resize-none"
                />

                {/* Parse status */}
                {hasText && parseResult && (
                  <div className={`text-xs ${parseResult.error ? "text-red-400" : "text-gray-400"}`}>
                    {getParseResultSummary(parseResult)}
                  </div>
                )}
              </div>

              {/* Settings */}
              <div className="card-retro p-4 space-y-4">
                <h3 className="text-sm font-medium text-gray-300">Character Settings</h3>

                {/* Dimension presets */}
                <div role="group" aria-labelledby={`${fieldId}-character-size`}>
                  <span id={`${fieldId}-character-size`} className="block text-xs text-gray-400 mb-2">Character Size</span>
                  <DimensionPresetSelector
                    currentWidth={options.charWidth}
                    currentHeight={options.charHeight}
                    onSelect={(width, height) => {
                      updateOption("charWidth", width);
                      updateOption("charHeight", height);
                    }}
                  />
                </div>

                {/* Manual dimensions */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor={`${fieldId}-width`} className="block text-xs text-gray-400 mb-1">Width</label>
                    <input
                      id={`${fieldId}-width`}
                      type="number"
                      min={1}
                      max={16}
                      value={options.charWidth}
                      onChange={(e) => updateOption("charWidth", parseInt(e.target.value) || 8)}
                      className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
                    />
                  </div>
                  <div>
                    <label htmlFor={`${fieldId}-height`} className="block text-xs text-gray-400 mb-1">Height</label>
                    <input
                      id={`${fieldId}-height`}
                      type="number"
                      min={1}
                      max={16}
                      value={options.charHeight}
                      onChange={(e) => updateOption("charHeight", parseInt(e.target.value) || 8)}
                      className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
                    />
                  </div>
                </div>

                {/* Padding direction */}
                <div role="group" aria-labelledby={`${fieldId}-padding-direction`}>
                  <span id={`${fieldId}-padding-direction`} className="block text-xs text-gray-400 mb-2">Padding Direction</span>
                  <PaddingDirectionSelector
                    value={options.padding}
                    onChange={(padding) => updateOption("padding", padding)}
                  />
                </div>

                {/* Bit direction */}
                <div role="group" aria-labelledby={`${fieldId}-bit-direction`}>
                  <span id={`${fieldId}-bit-direction`} className="block text-xs text-gray-400 mb-2">Bit Direction</span>
                  <BitDirectionSelector
                    value={options.bitDirection}
                    onChange={(bitDirection) => updateOption("bitDirection", bitDirection)}
                  />
                </div>

                {/* Byte order - only for multi-byte rows (width > 8) */}
                {options.charWidth > 8 && (
                  <div role="group" aria-labelledby={`${fieldId}-byte-order`}>
                    <span id={`${fieldId}-byte-order`} className="block text-xs text-gray-400 mb-2">Byte Order</span>
                    <ByteOrderSelector
                      value={options.byteOrder ?? "big"}
                      onChange={(byteOrder) => updateOption("byteOrder", byteOrder)}
                    />
                    <p className="text-xs text-gray-600 mt-1">Controls byte arrangement in multi-byte rows</p>
                  </div>
                )}
              </div>

              {/* Tips */}
              <div className="text-xs text-gray-400 space-y-1">
                <p>
                  <strong>Supported formats:</strong>
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-gray-600">
                  <li>
                    Hex: <code className="text-retro-violet-text">0x00</code>, <code className="text-retro-violet-text">$FF</code>
                  </li>
                  <li>
                    Decimal: <code className="text-retro-violet-text">0</code>,{" "}
                    <code className="text-retro-violet-text">255</code>
                  </li>
                  <li>
                    Binary: <code className="text-retro-violet-text">0b00000000</code>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right: Character preview */}
            <div className="flex flex-col min-h-0 flex-1">
              <div className="card-retro p-3 flex flex-col flex-1 min-h-[300px] lg:min-h-[400px]">
                <div className="flex items-center justify-between mb-2 flex-shrink-0">
                  <span className="text-xs font-medium text-gray-400">
                    Preview ({formatCount(parseResult?.characters.length || 0, "character")})
                  </span>
                  {hasCharacters && (
                    <span className="text-xs text-gray-400">
                      {options.charWidth}x{options.charHeight} pixels each
                      {previewDimensions.scale > 1 && ` - ${previewDimensions.scale}x`}
                    </span>
                  )}
                </div>

                {hasCharacters ? (
                  <div
                    ref={previewContainerRef}
                    className="bg-black/50 rounded p-2 flex-1 overflow-auto flex items-start justify-center"
                  >
                    <CharacterPreview
                      characters={parseResult.characters}
                      config={parseResult.config}
                      maxCharacters={512}
                      maxWidth={previewDimensions.maxWidth}
                      maxHeight={previewDimensions.maxHeight}
                      scale={previewDimensions.scale}
                      showCharacterBorders
                      characterBorderColor="rgba(139, 92, 246, 0.4)"
                    />
                  </div>
                ) : (
                  <div
                    ref={previewContainerRef}
                    className="flex-1 flex flex-col items-center justify-center text-center text-gray-400"
                  >
                    <FileWithLinesIcon strokeWidth={1} className="w-12 h-12 mb-3 text-gray-700" />
                    <p className="text-sm">
                      {hasText && parseResult?.error ? parseResult.error : "Paste byte data to preview characters"}
                    </p>
                  </div>
                )}
              </div>

              {hasCharacters && (
                <div className="text-xs text-gray-400 space-y-1 mt-4 flex-shrink-0">
                  <p>
                    Characters will be imported at {options.charWidth}x{options.charHeight} pixels.
                  </p>
                  <p>If characters look wrong, try changing the bit direction or padding.</p>
                </div>
              )}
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

      {/* Step 2: Metadata */}
      {step === 2 && (
        <div className="space-y-6 max-w-2xl mx-auto">
          <MetadataStep
            name={metadata.name}
            onNameChange={setName}
            description={metadata.description}
            onDescriptionChange={setDescription}
            manufacturer={metadata.manufacturer}
            onManufacturerChange={setManufacturer}
            system={metadata.system}
            onSystemChange={setSystem}
            chip={metadata.chip}
            onChipChange={setChip}
            locale={metadata.locale}
            onLocaleChange={setLocale}
            source={metadata.source}
            onSourceChange={setSource}
            tags={metadata.tags}
            onTagsChange={setTags}
          />

          {/* Navigation */}
          <div className="flex justify-between pt-4">
            <Button onClick={handleBack} variant="ghost">
              Back
            </Button>
            <Button onClick={handleNext} disabled={!isMetadataValid} variant="cyan">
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
                <span className="ml-2 text-gray-200">{metadata.name}</span>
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
              {metadata.description && (
                <div className="col-span-2">
                  <span className="text-gray-400">Description:</span>
                  <span className="ml-2 text-gray-200">{metadata.description}</span>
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
              <Button onClick={() => onSave(false)} disabled={!canSave || saving} variant="cyan">
                {saving ? "Saving..." : "Save to Library"}
              </Button>
              <Button onClick={() => onSave(true)} disabled={!canSave || saving} variant="pink">
                {saving ? "Saving..." : "Save & Edit"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ImportWizardLayout>
  );
}
