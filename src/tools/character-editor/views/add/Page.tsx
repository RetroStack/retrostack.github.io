"use client";

import { NAME_REQUIRED, SET_NOT_SAVED, noSetsLine, rangeHint } from "@/tools/character-editor/lib/messages";
import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { ImportStepIndicator } from "@/core/components/wizard/ImportStepIndicator";
import { MetadataStep } from "@/tools/character-editor/components/import/MetadataStep";
import { LibraryCardCompact } from "@/tools/character-editor/components/library/LibraryCard";
import { DimensionPresetSelector } from "@/tools/character-editor/components/selectors/DimensionPresetSelector";
import { CharacterCountPresetSelector } from "@/tools/character-editor/components/selectors/CharacterCountPresetSelector";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { useToolEditorReturn } from "@/core/hooks/useToolContext";
import {
  CharacterSetConfig,
  AnchorPoint,
  SerializedCharacterSet,
  createDefaultConfig,
} from "@/tools/character-editor/lib/types";
import { buildNewSet, copySources, MAX_NEW_CHARACTERS, MAX_NEW_DIMENSION } from "@/tools/character-editor/lib/library/newSets";
import { useAddAgentTools } from "@/tools/character-editor/views/add/useAddAgentTools";
import { getAnchorPositions, getAnchorPositionLabel } from "@/tools/character-editor/lib/presets";
import { errorMessage } from "@/core/lib/errors";
import { useMetadataFormState } from "@/core/hooks/useMetadataFormState";
import { editHref } from "@/tools/character-editor/lib/library/setActions";
import { CopyIcon, PlusIcon } from "@/core/components/icons/ActionIcons";
import { SearchIcon } from "@/core/components/icons/ViewIcons";

type SourceMode = "copy" | "new";
type WizardStep = 1 | 2 | 3 | 4;

// Get anchor positions from centralized presets
const ANCHOR_POSITIONS = getAnchorPositions();

/**
 * Add view for the Character ROM Editor - Multi-step wizard to create new character set
 */
export function Page() {
  const router = useRouter();
  const library = useCharacterLibrary();
  const { characterSets, save, loading } = library;
  const { backUrl, backLabel } = useToolEditorReturn();

  useAddAgentTools({ library, push: router.push });

  // Current step
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: Metadata state
  const form = useMetadataFormState();
  const { name, description, manufacturer, system, chip, locale, source, tags } = form.values;
  const { setName, setDescription, setManufacturer, setSystem, setChip, setLocale, setSource, setTags } = form;

  // Step 2: Source mode
  const [sourceMode, setSourceMode] = useState<SourceMode>("new");

  // Step 3a: Selected source for copy
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Step 3b / Step 4a: Dimensions and count
  const [config, setConfig] = useState<CharacterSetConfig>(createDefaultConfig());
  const [characterCount, setCharacterCount] = useState(256);
  const [anchor, setAnchor] = useState<AnchorPoint>("tl");

  // Saving state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Get selected source set
  const selectedSource = useMemo(() => {
    if (!selectedSourceId) return null;
    return characterSets.find((s) => s.metadata.id === selectedSourceId) || null;
  }, [characterSets, selectedSourceId]);

  // Filter character sets for selection
  const filteredSets = useMemo(() => copySources(characterSets, searchQuery), [characterSets, searchQuery]);

  // Check if dimensions differ from source
  const dimensionsDiffer = useMemo(() => {
    if (!selectedSource) return false;
    return config.width !== selectedSource.config.width || config.height !== selectedSource.config.height;
  }, [selectedSource, config.width, config.height]);

  // Step labels
  const stepLabels = useMemo(() => {
    if (sourceMode === "copy") {
      return ["Metadata", "Source", "Select Set", "Dimensions"];
    }
    return ["Metadata", "Source", "Dimensions"];
  }, [sourceMode]);

  const totalSteps = sourceMode === "copy" ? 4 : 3;

  // Step validation
  const canProceedStep1 = name.trim().length > 0;
  const canProceedStep3 = sourceMode === "new" || selectedSourceId !== null;
  const canSave = canProceedStep1 && canProceedStep3;

  // Handlers
  const handleNext = useCallback(() => {
    if (step < totalSteps) {
      setStep((step + 1) as WizardStep);
    }
  }, [step, totalSteps]);

  const handleBack = useCallback(() => {
    if (step > 1) {
      setStep((step - 1) as WizardStep);
    }
  }, [step]);

  const handleSourceModeChange = useCallback((mode: SourceMode) => {
    setSourceMode(mode);
    // Reset source selection when switching modes
    if (mode === "new") {
      setSelectedSourceId(null);
    }
  }, []);

  const handleSelectSource = useCallback((set: SerializedCharacterSet) => {
    setSelectedSourceId(set.metadata.id);
    // Set default dimensions from source
    setConfig((prev) => ({
      ...prev,
      width: set.config.width,
      height: set.config.height,
    }));
  }, []);

  // A number outside what a field takes is not taken, and the field keeps its value: this says why.
  const [sizeHint, setSizeHint] = useState<string | null>(null);
  const [countHint, setCountHint] = useState<string | null>(null);

  const handleWidthChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (isNaN(value)) return;
    const taken = value >= 1 && value <= MAX_NEW_DIMENSION;
    setSizeHint(taken ? null : rangeHint("Width", 1, MAX_NEW_DIMENSION, "pixels"));
    if (taken) setConfig((prev) => ({ ...prev, width: value }));
  }, []);

  const handleHeightChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (isNaN(value)) return;
    const taken = value >= 1 && value <= MAX_NEW_DIMENSION;
    setSizeHint(taken ? null : rangeHint("Height", 1, MAX_NEW_DIMENSION, "pixels"));
    if (taken) setConfig((prev) => ({ ...prev, height: value }));
  }, []);

  const handleCharacterCountChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (isNaN(value)) return;
    const taken = value >= 1 && value <= MAX_NEW_CHARACTERS;
    setCountHint(taken ? null : rangeHint("The character count", 1, MAX_NEW_CHARACTERS, "characters"));
    if (taken) setCharacterCount(value);
  }, []);

  const handlePresetClick = useCallback((width: number, height: number) => {
    setConfig((prev) => ({ ...prev, width, height }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      setSaveError(NAME_REQUIRED);
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);

      const details = { name, description, source, manufacturer, system, chip, locale, tags };
      const characterSet =
        sourceMode === "copy" && selectedSource
          ? buildNewSet(details, { mode: "copy", config, from: selectedSource, anchor })
          : buildNewSet(details, { mode: "new", config, characterCount });
      const id = await save(characterSet);
      router.push(editHref(id));
    } catch (e) {
      setSaveError(errorMessage(e, SET_NOT_SAVED));
    } finally {
      setSaving(false);
    }
  }, [
    name,
    description,
    source,
    manufacturer,
    system,
    chip,
    locale,
    tags,
    config,
    sourceMode,
    selectedSource,
    characterCount,
    anchor,
    save,
    router,
  ]);

  return (
    <PageLayout title="Create Character Set" titleColor="amber" backUrl={backUrl} backText={backLabel}>
      {/* Step indicator */}
      <ImportStepIndicator currentStep={step} totalSteps={totalSteps} labels={stepLabels} />

      {/* Step content */}
      <div className="max-w-2xl mx-auto">
        {/* Step 1: Metadata */}
        {step === 1 && (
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
              autoFocusName
            />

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
              <h2 className="text-lg font-medium text-gray-200 mb-2">Character Source</h2>
              <p className="text-sm text-gray-400">Choose how to create your character set</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Create New */}
              <button
                onClick={() => handleSourceModeChange("new")}
                className={`
                      p-6 rounded-lg border-2 text-left transition-all
                      ${
                        sourceMode === "new"
                          ? "border-retro-pink bg-retro-pink/10"
                          : "border-retro-grid/50 hover:border-retro-grid"
                      }
                    `}
              >
                <div className="w-10 h-10 rounded-full bg-retro-purple/30 flex items-center justify-center mb-3">
                  <PlusIcon className="w-5 h-5 text-retro-pink" />
                </div>
                <h3 className="text-sm font-medium text-gray-200 mb-1">Create New</h3>
                <p className="text-xs text-gray-400">Start with empty characters</p>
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
                <p className="text-xs text-gray-400">Use another set as starting point</p>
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

        {/* Step 3a: Select Source Set (Copy mode) */}
        {step === 3 && sourceMode === "copy" && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-lg font-medium text-gray-200 mb-2">Select Source</h2>
              <p className="text-sm text-gray-400">Choose a character set to copy from</p>
            </div>

            {/* Search */}
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search character sets..."
                className="w-full px-3 py-2 pl-10 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            </div>

            {/* Character set list */}
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {loading ? (
                <div className="text-center py-8 text-gray-400">Loading...</div>
              ) : filteredSets.length === 0 ? (
                <div className="text-center py-8 text-gray-400">{noSetsLine(searchQuery.trim() !== "")}</div>
              ) : (
                filteredSets.map((set) => (
                  <LibraryCardCompact
                    key={set.metadata.id}
                    characterSet={set}
                    isSelected={selectedSourceId === set.metadata.id}
                    onClick={() => handleSelectSource(set)}
                  />
                ))
              )}
            </div>

            {/* Selected info */}
            {selectedSource && (
              <div className="text-xs text-gray-400 text-center">
                Selected: {selectedSource.metadata.name} ({selectedSource.config.width}x{selectedSource.config.height})
              </div>
            )}

            {/* Navigation */}
            <div className="flex justify-between pt-4">
              <Button onClick={handleBack} variant="ghost">
                Back
              </Button>
              <Button onClick={handleNext} disabled={!canProceedStep3} variant="cyan">
                Next
              </Button>
            </div>
          </div>
        )}

        {/* Step 3b: Dimensions (New mode) OR Step 4a: Dimensions (Copy mode) */}
        {((step === 3 && sourceMode === "new") || (step === 4 && sourceMode === "copy")) && (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-lg font-medium text-gray-200 mb-2">
                {sourceMode === "copy" ? "Target Dimensions" : "Character Dimensions"}
              </h2>
              <p className="text-sm text-gray-400">
                {sourceMode === "copy"
                  ? "Set the dimensions for the new character set"
                  : "Configure the size of each character"}
              </p>
            </div>

            <div className="card-retro p-6 space-y-6">
              {/* Source dimensions info (copy mode) */}
              {sourceMode === "copy" && selectedSource && (
                <div className="text-sm text-gray-400 text-center pb-4 border-b border-retro-grid/30">
                  Source dimensions: {selectedSource.config.width}x{selectedSource.config.height}
                </div>
              )}

              {/* Dimensions */}
              <div>
                <h3 className="text-sm font-medium text-gray-300 mb-3">Dimensions</h3>
                <div className="grid grid-cols-2 gap-4 max-w-xs">
                  <div>
                    <label htmlFor="width" className="block text-xs text-gray-400 mb-1">
                      Width (pixels)
                    </label>
                    <input
                      type="number"
                      id="width"
                      min={1}
                      max={MAX_NEW_DIMENSION}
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
                      max={MAX_NEW_DIMENSION}
                      value={config.height}
                      onChange={handleHeightChange}
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
                    />
                  </div>
                </div>
                {sizeHint && (
                  <p role="status" className="text-xs mt-2 text-retro-amber-text">
                    {sizeHint}
                  </p>
                )}

                {/* Quick presets */}
                <div className="mt-3">
                  <DimensionPresetSelector
                    currentWidth={config.width}
                    currentHeight={config.height}
                    onSelect={handlePresetClick}
                  />
                </div>
              </div>

              {/* Anchor point (only show if dimensions differ in copy mode) */}
              {sourceMode === "copy" && dimensionsDiffer && (
                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-2">Anchor Position</h3>
                  <p className="text-xs text-gray-400 mb-3">Select where to anchor content when resizing</p>
                  <div className="grid grid-cols-3 gap-1 w-32 mx-auto">
                    {ANCHOR_POSITIONS.map((pos) => {
                      const isSelected = anchor === pos;
                      return (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setAnchor(pos)}
                          className={`
                                w-10 h-10 rounded border-2 transition-all
                                flex items-center justify-center
                                ${
                                  isSelected
                                    ? "border-retro-cyan bg-retro-cyan/20"
                                    : "border-retro-grid/50 bg-retro-dark hover:border-retro-grid"
                                }
                              `}
                          title={getAnchorPositionLabel(pos)}
                        >
                          <div
                            className={`
                                  w-3 h-3 rounded-sm transition-colors
                                  ${isSelected ? "bg-retro-cyan" : "bg-gray-600"}
                                `}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-gray-400 mt-3 text-center">
                    Characters will be resized from {selectedSource?.config.width}x{selectedSource?.config.height} to{" "}
                    {config.width}x{config.height}
                  </p>
                </div>
              )}

              {/* Character count (only for new mode) */}
              {sourceMode === "new" && (
                <div>
                  <h3 className="text-sm font-medium text-gray-300 mb-3">Number of Characters</h3>
                  <div className="max-w-xs">
                    <input
                      type="number"
                      id="characterCount"
                      min={1}
                      max={MAX_NEW_CHARACTERS}
                      value={characterCount}
                      onChange={handleCharacterCountChange}
                      className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan mb-3"
                    />
                    {countHint && (
                      <p role="status" className="text-xs mt-2 text-retro-amber-text">
                        {countHint}
                      </p>
                    )}
                    <CharacterCountPresetSelector
                      currentCount={characterCount}
                      onSelect={(count) => setCharacterCount(count)}
                    />
                  </div>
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
