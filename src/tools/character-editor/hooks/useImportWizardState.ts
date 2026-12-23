/**
 * Import Wizard State Hook
 *
 * Provides common state management for character set import wizards.
 * Handles metadata fields, wizard navigation, and save logic.
 *
 * @module hooks/character-editor/useImportWizardState
 */

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useCharacterLibrary } from "./useCharacterLibrary";
import { useToolEditorReturn } from "@/core/hooks/useToolContext";
import { importedSet } from "@/tools/character-editor/lib/library/newSets";
import { saveUnderFreeName } from "@/tools/character-editor/lib/library/setActions";
import { CharacterSetConfig, Character, CharacterSet, CharacterSetOrigin } from "@/tools/character-editor/lib/types";
import { errorMessage } from "@/core/lib/errors";

export type WizardStep = 1 | 2 | 3;

/** Common metadata state for imports */
export interface ImportMetadataState {
  name: string;
  description: string;
  manufacturer: string;
  system: string;
  chip: string;
  locale: string;
  source: string;
  tags: string[];
}

/** Options for the import wizard hook */
export interface UseImportWizardStateOptions {
  /** The import origin type */
  origin: CharacterSetOrigin;
  /** Initial name for the character set */
  initialName?: string;
  /** Number of wizard steps (default: 3) */
  totalSteps?: number;
}

/** Result returned by the hook */
export interface UseImportWizardStateResult {
  // Navigation
  step: WizardStep;
  setStep: (step: WizardStep) => void;
  handleNext: () => void;
  handleBack: () => void;

  // Metadata
  metadata: ImportMetadataState;
  setName: (name: string) => void;
  setDescription: (description: string) => void;
  setManufacturer: (manufacturer: string) => void;
  setSystem: (system: string) => void;
  setChip: (chip: string) => void;
  setLocale: (locale: string) => void;
  setSource: (source: string) => void;
  setTags: (tags: string[]) => void;

  // Saving
  saving: boolean;
  saveError: string | null;
  setSaveError: (error: string | null) => void;

  /**
   * Save the character set to the library.
   * @param characters - The parsed characters
   * @param config - The character set configuration
   * @param openEditor - Whether to open the editor after saving
   */
  handleSave: (characters: Character[], config: CharacterSetConfig, openEditor?: boolean) => Promise<void>;
  /** The library's save and name check, for an import that does not go through the wizard's steps. */
  save: (characterSet: CharacterSet) => Promise<string>;
  nameExists: (name: string) => Promise<boolean>;

  // URLs
  importHubUrl: string;
  router: ReturnType<typeof useRouter>;

  // Validation helpers
  isMetadataValid: boolean;
}

/**
 * Hook for managing import wizard state.
 *
 * Provides common functionality for:
 * - Wizard step navigation
 * - Metadata form state
 * - Save to library functionality
 *
 * @example
 * ```tsx
 * const {
 *   step,
 *   handleNext,
 *   handleBack,
 *   metadata,
 *   setName,
 *   handleSave,
 *   saving,
 *   saveError,
 * } = useImportWizardState({ origin: "binary" });
 *
 * // In step 2, use the MetadataStep component
 * <MetadataStep
 *   name={metadata.name}
 *   onNameChange={setName}
 *   // ... other fields
 * />
 *
 * // In step 3, save the character set
 * <Button onClick={() => handleSave(characters, config, false)}>
 *   Save to Library
 * </Button>
 * ```
 */
export function useImportWizardState(options: UseImportWizardStateOptions): UseImportWizardStateResult {
  const { origin, initialName = "", totalSteps = 3 } = options;

  const router = useRouter();
  const { save, nameExists } = useCharacterLibrary();
  const { buildEditorReturnParams } = useToolEditorReturn();
  const editorParams = buildEditorReturnParams();
  const importHubUrl = editorParams
    ? `/tools/character-rom-editor/import?${editorParams}`
    : "/tools/character-rom-editor/import";

  // Step state
  const [step, setStep] = useState<WizardStep>(1);

  // Metadata state
  const [name, setName] = useState(initialName);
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

  // Navigation handlers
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

  // Validation
  const isMetadataValid = name.trim().length > 0;

  // Save handler
  const handleSave = useCallback(
    async (characters: Character[], config: CharacterSetConfig, openEditor: boolean = false) => {
      if (!name.trim()) {
        setSaveError("Please provide a name for the character set");
        return;
      }

      if (characters.length === 0) {
        setSaveError("No characters to save");
        return;
      }

      try {
        setSaving(true);
        setSaveError(null);

        const characterSet = importedSet({ name, description, source, manufacturer, system, chip, locale, tags }, origin, characters, config);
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
    [name, description, source, manufacturer, system, chip, locale, tags, origin, save, nameExists, router],
  );

  return {
    // Navigation
    step,
    setStep,
    handleNext,
    handleBack,

    // Metadata
    metadata: {
      name,
      description,
      manufacturer,
      system,
      chip,
      locale,
      source,
      tags,
    },
    setName,
    setDescription,
    setManufacturer,
    setSystem,
    setChip,
    setLocale,
    setSource,
    setTags,

    // Saving
    saving,
    saveError,
    setSaveError,
    handleSave,
    save,
    nameExists,

    // URLs
    importHubUrl,
    router,

    // Validation
    isMetadataValid,
  };
}
