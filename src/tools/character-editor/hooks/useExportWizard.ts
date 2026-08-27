/**
 * Export Wizard State Management Hook
 *
 * Manages the complete state for the export wizard including:
 * - Step navigation
 * - ROM selection and ordering
 * - Format selection and options
 * - Preview generation
 * - Export execution
 *
 * @module hooks/character-editor/useExportWizard
 */
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import { useCharacterLibrary } from "./useCharacterLibrary";
import { useToast } from "@/core/components/toast/useToast";
import {
  WizardStep,
  WizardExportFormat,
  WIZARD_STEP_LABELS,
  FormatOptions,
  BinaryFormatOptions,
  SourceCodeFormatOptions,
  PngFormatOptions,
  ReferenceSheetFormatOptions,
  JsonFormatOptions,
  WizardRomEntry,
  WizardSourceTool,
  WizardBackNavigation,
  getDefaultJsonOptions,
  getBackNavigation,
} from "@/tools/character-editor/lib/exports/wizardTypes";
import {
  buildWizardUrl,
  parseWizardFullUrl,
  type WizardUrlFullState,
} from "@/tools/character-editor/lib/exports/urlSerialization";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import {
  getDefaultCHeaderOptions,
  getDefaultAssemblyOptions,
  getDefaultPngOptions,
  getDefaultReferenceSheetOptions,
} from "@/tools/character-editor/lib/exports/types";
import { bytesPerCharacter, CharacterSet } from "@/tools/character-editor/lib/types";
import { triggerDownload } from "@/core/lib/download";
import { generateBinaryByMode } from "@/tools/character-editor/lib/exports/multiModes";
import { exportToJson, exportMultipleToJson, createJsonBlob } from "@/tools/character-editor/lib/exports/jsonExport";
import {
  exportToCombinedCHeader,
  exportToCombinedAssembly,
  exportToSourceCodeZip,
  createSourceCodeBlob,
} from "@/tools/character-editor/lib/exports/sourceCodeMulti";
import { exportToCombinedPng, exportToPngZip } from "@/tools/character-editor/lib/exports/pngMulti";
import {
  exportToMultiPagePdf,
  exportToReferenceSheetZip,
} from "@/tools/character-editor/lib/exports/referenceSheetMulti";
import { exportToReferenceSheet, exportToReferenceSheetPdf } from "@/tools/character-editor/lib/exports/referenceSheet";
import { exportToPng } from "@/tools/character-editor/lib/exports/png";
import type { MultiBinaryOptions, RomEntry } from "@/tools/character-editor/lib/exports/multi";

/**
 * Options for useExportWizard hook
 */
export interface UseExportWizardOptions {
  /** Callback when export completes successfully */
  onExportComplete?: () => void;
}

/**
 * Return type for useExportWizard hook
 */
export interface UseExportWizardReturn {
  // Loading/error state
  loading: boolean;
  error: string | null;

  // Step navigation
  currentStep: WizardStep;
  stepLabels: string[];
  goNext: () => void;
  goBack: () => void;
  goToStep: (step: WizardStep) => void;
  canGoNext: boolean;
  canGoBack: boolean;

  // ROM selection (Step 1)
  selectedRomIds: string[];
  roms: WizardRomEntry[];
  loadedCharacterSets: Map<string, CharacterSet>;
  addRom: (id: string) => Promise<void>;
  addRoms: (ids: string[]) => Promise<void>;
  removeRom: (id: string) => void;
  reorderRoms: (fromIndex: number, toIndex: number) => void;
  clearRoms: () => void;

  // Format selection (Step 2)
  exportFormat: WizardExportFormat;
  setExportFormat: (format: WizardExportFormat) => void;

  // Format options (Step 3)
  formatOptions: FormatOptions;
  updateFormatOptions: (options: Partial<FormatOptions>) => void;
  updateBinaryOptions: (options: Partial<BinaryFormatOptions>) => void;
  updateSourceCodeOptions: (options: Partial<SourceCodeFormatOptions>) => void;
  updatePngOptions: (options: Partial<PngFormatOptions>) => void;
  updateReferenceSheetOptions: (options: Partial<ReferenceSheetFormatOptions>) => void;
  updateJsonOptions: (options: Partial<JsonFormatOptions>) => void;

  // Export (Step 4)
  filename: string;
  setFilename: (filename: string) => void;
  exporting: boolean;
  executeExport: () => Promise<void>;
  copyToClipboard: () => Promise<boolean>;

  // Utility
  isMultiRom: boolean;
  totalSize: number;
  refreshFromUrl: () => Promise<void>;

  // Navigation
  source: WizardSourceTool | undefined;
  backNavigation: WizardBackNavigation;
}

/**
 * Get default format options for a given format
 */
function getDefaultFormatOptions(format: WizardExportFormat, romName: string = ""): FormatOptions {
  switch (format) {
    case "binary":
      return {
        format: "binary",
        padding: "right",
        bitDirection: "msb",
        byteOrder: "big",
        layoutOptions: getDefaultLayoutOptions("pack"),
      };
    case "source-code":
      return {
        format: "source-code",
        language: "c-header",
        padding: "right",
        bitDirection: "msb",
        byteOrder: "big",
        cHeaderOptions: getDefaultCHeaderOptions(romName),
        assemblyOptions: getDefaultAssemblyOptions(romName),
        multiRomOutput: "combined",
      };
    case "png":
      return {
        format: "png",
        pngOptions: getDefaultPngOptions(),
        multiRomOutput: "combined",
      };
    case "reference-sheet":
      return {
        format: "reference-sheet",
        referenceSheetOptions: getDefaultReferenceSheetOptions(romName),
      };
    case "json":
      return getDefaultJsonOptions();
  }
}

/**
 * Generate a suggested filename based on ROMs and format
 */
export function generateFilename(roms: WizardRomEntry[], format: WizardExportFormat): string {
  if (roms.length === 0) return "export";

  const slug = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  /*
   * Two or three ROMs are named by their families, deduplicated.
   *
   * It used to join the first word of each name unconditionally, and every
   * TRS-80 character set begins "TRS-80" — so exporting three of them produced
   * `trs-80-trs-80-trs-80.bin`, which is longer than "multi" and says less. When
   * the families collapse to fewer names than there are ROMs, the count carries
   * the rest.
   */
  const families = [...new Set(roms.map((r) => slug(r.name.split(/\s+/)[0])))];

  const baseName =
    roms.length === 1
      ? slug(roms[0].name)
      : roms.length <= 3
        ? families.join("-") + (families.length < roms.length ? `-${roms.length}` : "")
        : `multi-rom-${roms.length}`;

  const extensions: Record<WizardExportFormat, string> = {
    binary: ".bin",
    "source-code": ".h",
    png: ".png",
    "reference-sheet": ".pdf",
    json: ".json",
  };

  return baseName + extensions[format];
}

/**
 * Hook for managing export wizard state
 */
export function useExportWizard(options?: UseExportWizardOptions): UseExportWizardReturn {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const toast = useToast();
  const { getById, loading: libraryLoading } = useCharacterLibrary();

  // Track if initial URL state has been applied
  const initializedRef = useRef(false);

  // URL sync refs for preventing circular updates and debouncing
  const urlSyncRef = useRef({
    isUpdatingFromUrl: false, // Flag to prevent circular URL→state→URL loops
    lastSerializedUrl: "", // Compare before updating to avoid unnecessary replaceState
    updateTimer: null as ReturnType<typeof setTimeout> | null,
  });

  // Core state - initialize with defaults, URL state applied in effect
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);
  const [exporting, setExporting] = useState(false);

  // ROM selection state
  const [selectedRomIds, setSelectedRomIds] = useState<string[]>([]);
  const [roms, setRoms] = useState<WizardRomEntry[]>([]);
  const [loadedCharacterSets, setLoadedCharacterSets] = useState<Map<string, CharacterSet>>(new Map());

  // Format state
  const [exportFormat, setExportFormat] = useState<WizardExportFormat>("binary");
  const [formatOptions, setFormatOptions] = useState<FormatOptions>(getDefaultFormatOptions("binary"));

  // Source tracking for back navigation
  const [source, setSource] = useState<WizardSourceTool | undefined>(undefined);

  // Filename
  const [filename, setFilename] = useState("");

  // Derived state
  const isMultiRom = roms.length > 1;
  const totalSize = useMemo(() => roms.reduce((sum, rom) => sum + rom.size, 0), [roms]);
  const backNavigation = useMemo(() => getBackNavigation(source), [source]);

  // Load ROMs from IDs
  const loadRomsFromIds = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) {
        setRoms([]);
        setLoadedCharacterSets(new Map());
        return;
      }

      const loadedRoms: WizardRomEntry[] = [];
      const loadedSets = new Map<string, CharacterSet>();

      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        try {
          const characterSet = await getById(id);
          if (characterSet) {
            const size = characterSet.characters.length * bytesPerCharacter(characterSet.config);
            loadedRoms.push({
              id,
              name: characterSet.metadata.name,
              characterCount: characterSet.characters.length,
              size,
              colorIndex: i,
              type: "character-set",
            });
            loadedSets.set(id, characterSet);
          }
        } catch (e) {
          console.error(`Failed to load character set ${id}:`, e);
        }
      }

      setRoms(loadedRoms);
      setLoadedCharacterSets(loadedSets);

      // Update filename if not set
      if (!filename && loadedRoms.length > 0) {
        setFilename(generateFilename(loadedRoms, exportFormat));
      }
    },
    [getById, filename, exportFormat],
  );

  // Initial load from URL state - runs once after library is ready
  useEffect(() => {
    async function init() {
      // Skip if already initialized or library still loading
      if (initializedRef.current || libraryLoading) return;
      initializedRef.current = true;

      try {
        setLoading(true);
        setError(null);

        // Parse full URL state including hash for format options
        const hash = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
        const fullState = parseWizardFullUrl(searchParams, hash);

        // Mark that we're updating from URL to prevent circular updates
        urlSyncRef.current.isUpdatingFromUrl = true;

        // Apply URL state
        if (fullState.format) {
          setExportFormat(fullState.format);
          // Use format options from URL if available, otherwise use defaults
          if (fullState.formatOptions) {
            setFormatOptions(fullState.formatOptions);
          } else {
            setFormatOptions(getDefaultFormatOptions(fullState.format));
          }
        }
        if (fullState.step) {
          setCurrentStep(fullState.step);
        }
        if (fullState.ids && fullState.ids.length > 0) {
          setSelectedRomIds(fullState.ids);
          await loadRomsFromIds(fullState.ids);
        }
        if (fullState.source) {
          setSource(fullState.source);
        }
        if (fullState.filename) {
          setFilename(fullState.filename);
        }

        // Reset the flag after state updates complete
        requestAnimationFrame(() => {
          urlSyncRef.current.isUpdatingFromUrl = false;
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to initialize wizard");
        urlSyncRef.current.isUpdatingFromUrl = false;
      } finally {
        setLoading(false);
      }
    }

    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryLoading]);

  // Legacy updateUrl function - kept for backward compatibility with ROM management
  // but now deferred to the debounced URL sync effect for actual updates
  const updateUrl = useCallback((_ids: string[]) => {
    // URL updates are now handled by the debounced URL sync effect
    // This function is kept to maintain the existing API but no longer
    // directly updates the URL - that's handled by the central sync effect
  }, []);

  // Debounced URL sync when state changes
  useEffect(() => {
    // Don't sync until initialized
    if (!initializedRef.current) return;
    // Don't sync if we're currently updating from URL (prevents circular updates)
    if (urlSyncRef.current.isUpdatingFromUrl) return;

    // Clear existing timer
    if (urlSyncRef.current.updateTimer) {
      clearTimeout(urlSyncRef.current.updateTimer);
    }

    // Debounce 300ms to batch rapid state changes
    urlSyncRef.current.updateTimer = setTimeout(() => {
      const state: WizardUrlFullState = {
        ids: selectedRomIds,
        format: exportFormat,
        step: currentStep,
        source,
        filename: filename || undefined,
        formatOptions,
      };

      const url = buildWizardUrl(state, pathname);

      // Only update if URL actually changed
      if (url !== urlSyncRef.current.lastSerializedUrl) {
        urlSyncRef.current.lastSerializedUrl = url;
        window.history.replaceState(null, "", url);
      }
    }, 300);

    return () => {
      if (urlSyncRef.current.updateTimer) {
        clearTimeout(urlSyncRef.current.updateTimer);
      }
    };
  }, [selectedRomIds, exportFormat, currentStep, source, filename, formatOptions, pathname]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash.slice(1);
      const fullState = parseWizardFullUrl(params, hash);

      // Mark that we're updating from URL
      urlSyncRef.current.isUpdatingFromUrl = true;

      // Apply state from URL
      if (fullState.ids) {
        setSelectedRomIds(fullState.ids);
        loadRomsFromIds(fullState.ids);
      }
      if (fullState.format) {
        setExportFormat(fullState.format);
      }
      if (fullState.step) {
        setCurrentStep(fullState.step);
      }
      if (fullState.source) {
        setSource(fullState.source);
      }
      if (fullState.filename) {
        setFilename(fullState.filename);
      }
      if (fullState.formatOptions) {
        setFormatOptions(fullState.formatOptions);
      }

      // Reset the flag after state updates complete
      requestAnimationFrame(() => {
        urlSyncRef.current.isUpdatingFromUrl = false;
      });
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [loadRomsFromIds]);

  // ROM management
  const addRom = useCallback(
    async (id: string) => {
      if (selectedRomIds.includes(id)) return;

      const characterSet = await getById(id);
      if (!characterSet) {
        toast.error("ROM not found");
        return;
      }

      const newIds = [...selectedRomIds, id];
      setSelectedRomIds(newIds);
      updateUrl(newIds);

      const size = characterSet.characters.length * bytesPerCharacter(characterSet.config);
      const newRom: WizardRomEntry = {
        id,
        name: characterSet.metadata.name,
        characterCount: characterSet.characters.length,
        size,
        colorIndex: roms.length,
        type: "character-set",
      };

      setRoms((prev) => [...prev, newRom]);
      setLoadedCharacterSets((prev) => new Map(prev).set(id, characterSet));
    },
    [selectedRomIds, roms.length, getById, toast, updateUrl],
  );

  const addRoms = useCallback(
    async (ids: string[]) => {
      const newIds = ids.filter((id) => !selectedRomIds.includes(id));
      if (newIds.length === 0) return;

      const allIds = [...selectedRomIds, ...newIds];
      setSelectedRomIds(allIds);
      updateUrl(allIds);

      await loadRomsFromIds(allIds);
      toast.success(`Added ${newIds.length} ROM${newIds.length !== 1 ? "s" : ""}`);
    },
    [selectedRomIds, loadRomsFromIds, toast, updateUrl],
  );

  const removeRom = useCallback(
    (id: string) => {
      const newIds = selectedRomIds.filter((romId) => romId !== id);
      setSelectedRomIds(newIds);
      updateUrl(newIds);

      // Update roms with re-indexed colors
      setRoms((prev) => prev.filter((rom) => rom.id !== id).map((rom, index) => ({ ...rom, colorIndex: index })));
      setLoadedCharacterSets((prev) => {
        const newMap = new Map(prev);
        newMap.delete(id);
        return newMap;
      });
    },
    [selectedRomIds, updateUrl],
  );

  const reorderRoms = useCallback(
    (fromIndex: number, toIndex: number) => {
      // Compute new order first
      const newIds = [...selectedRomIds];
      const [removedId] = newIds.splice(fromIndex, 1);
      newIds.splice(toIndex, 0, removedId);

      // Update state
      setSelectedRomIds(newIds);
      setRoms((prev) => {
        const newRoms = [...prev];
        const [removed] = newRoms.splice(fromIndex, 1);
        newRoms.splice(toIndex, 0, removed);
        // Re-index colors
        return newRoms.map((rom, index) => ({ ...rom, colorIndex: index }));
      });

      // Update URL after state updates (not inside setter)
      updateUrl(newIds);
    },
    [selectedRomIds, updateUrl],
  );

  const clearRoms = useCallback(() => {
    setSelectedRomIds([]);
    setRoms([]);
    setLoadedCharacterSets(new Map());
    updateUrl([]);
  }, [updateUrl]);

  // Format selection
  const handleSetExportFormat = useCallback(
    (format: WizardExportFormat) => {
      setExportFormat(format);
      const romName = roms.length > 0 ? roms[0].name : "";
      setFormatOptions(getDefaultFormatOptions(format, romName));
      setFilename(generateFilename(roms, format));
    },
    [roms],
  );

  // Format options updates
  const updateFormatOptions = useCallback((options: Partial<FormatOptions>) => {
    setFormatOptions((prev) => ({ ...prev, ...options }) as FormatOptions);
  }, []);

  const updateBinaryOptions = useCallback((options: Partial<BinaryFormatOptions>) => {
    setFormatOptions((prev) => {
      if (prev.format !== "binary") return prev;
      return { ...prev, ...options };
    });
  }, []);

  const updateSourceCodeOptions = useCallback((options: Partial<SourceCodeFormatOptions>) => {
    setFormatOptions((prev) => {
      if (prev.format !== "source-code") return prev;
      return { ...prev, ...options };
    });
  }, []);

  const updatePngOptions = useCallback((options: Partial<PngFormatOptions>) => {
    setFormatOptions((prev) => {
      if (prev.format !== "png") return prev;
      return { ...prev, ...options };
    });
  }, []);

  const updateReferenceSheetOptions = useCallback((options: Partial<ReferenceSheetFormatOptions>) => {
    setFormatOptions((prev) => {
      if (prev.format !== "reference-sheet") return prev;
      return { ...prev, ...options };
    });
  }, []);

  const updateJsonOptions = useCallback((options: Partial<JsonFormatOptions>) => {
    setFormatOptions((prev) => {
      if (prev.format !== "json") return prev;
      return { ...prev, ...options };
    });
  }, []);

  // Step navigation
  const canGoNext = useMemo(() => {
    switch (currentStep) {
      case 1:
        return roms.length > 0;
      case 2:
        return !!exportFormat;
      case 3:
        return true; // Options always valid with defaults
      case 4:
        return !!filename && !exporting;
      default:
        return false;
    }
  }, [currentStep, roms.length, exportFormat, filename, exporting]);

  const canGoBack = currentStep > 1;

  const goNext = useCallback(() => {
    if (canGoNext && currentStep < 4) {
      setCurrentStep((currentStep + 1) as WizardStep);
    }
  }, [canGoNext, currentStep]);

  const goBack = useCallback(() => {
    if (canGoBack) {
      setCurrentStep((currentStep - 1) as WizardStep);
    }
  }, [canGoBack, currentStep]);

  const goToStep = useCallback(
    (step: WizardStep) => {
      // Only allow going to completed steps or current step
      if (step <= currentStep || step === 1) {
        setCurrentStep(step);
      }
    },
    [currentStep],
  );

  // Get character sets from loaded map as array
  const getCharacterSetsArray = useCallback((): CharacterSet[] => {
    return roms.map((rom) => loadedCharacterSets.get(rom.id)).filter((cs): cs is CharacterSet => cs !== undefined);
  }, [roms, loadedCharacterSets]);

  // Convert to RomEntry for binary export
  const getRomEntries = useCallback((): RomEntry[] => {
    return roms.map((rom, index) => {
      const cs = loadedCharacterSets.get(rom.id);
      return {
        id: rom.id,
        characterSetId: rom.id,
        name: rom.name,
        characters: cs?.characters ?? [],
        config: cs?.config ?? { width: 8, height: 8, padding: "right" as const, bitDirection: "msb" as const },
        size: rom.size,
        color: `hsl(${(index * 137.5) % 360}, 70%, 60%)`,
      };
    });
  }, [roms, loadedCharacterSets]);

  // Export execution
  const executeExport = useCallback(async () => {
    if (roms.length === 0 || !filename) {
      toast.error("No ROMs selected or filename not set");
      return;
    }

    setExporting(true);

    try {
      let blob: Blob;
      let exportFilename = filename;
      const characterSets = getCharacterSetsArray();

      if (characterSets.length === 0) {
        throw new Error("No character sets loaded");
      }

      switch (formatOptions.format) {
        case "binary": {
          const romEntries = getRomEntries();
          const binaryOptions: MultiBinaryOptions = {
            padding: formatOptions.padding,
            bitDirection: formatOptions.bitDirection,
            byteOrder: formatOptions.byteOrder,
          };
          const binary = generateBinaryByMode(romEntries, binaryOptions, formatOptions.layoutOptions);
          blob = new Blob([new Uint8Array(binary)], { type: "application/octet-stream" });
          if (!exportFilename.endsWith(".bin")) {
            exportFilename += ".bin";
          }
          break;
        }

        case "json": {
          const jsonContent =
            roms.length === 1
              ? exportToJson(characterSets[0], formatOptions)
              : exportMultipleToJson(characterSets, formatOptions);
          blob = createJsonBlob(jsonContent);
          if (!exportFilename.endsWith(".json")) {
            exportFilename += ".json";
          }
          break;
        }

        case "source-code": {
          if (roms.length > 1 && formatOptions.multiRomOutput === "separate-zip") {
            blob = await exportToSourceCodeZip(characterSets, formatOptions);
            if (!exportFilename.endsWith(".zip")) {
              exportFilename = exportFilename.replace(/\.(h|asm)$/, "") + ".zip";
            }
          } else {
            const content =
              formatOptions.language === "c-header"
                ? exportToCombinedCHeader(characterSets, formatOptions)
                : exportToCombinedAssembly(characterSets, formatOptions);
            blob = createSourceCodeBlob(content, formatOptions.language === "c-header");
            const ext = formatOptions.language === "c-header" ? ".h" : ".asm";
            if (!exportFilename.endsWith(ext)) {
              exportFilename = exportFilename.replace(/\.(h|asm)$/, "") + ext;
            }
          }
          break;
        }

        case "png": {
          if (roms.length > 1 && formatOptions.multiRomOutput === "separate-zip") {
            blob = await exportToPngZip(characterSets, formatOptions);
            if (!exportFilename.endsWith(".zip")) {
              exportFilename = exportFilename.replace(/\.png$/, "") + ".zip";
            }
          } else if (roms.length > 1) {
            blob = await exportToCombinedPng(characterSets, formatOptions);
            if (!exportFilename.endsWith(".png")) {
              exportFilename += ".png";
            }
          } else {
            blob = await exportToPng(characterSets[0].characters, characterSets[0].config, formatOptions.pngOptions);
            if (!exportFilename.endsWith(".png")) {
              exportFilename += ".png";
            }
          }
          break;
        }

        case "reference-sheet": {
          if (roms.length > 1) {
            if (formatOptions.referenceSheetOptions.outputFormat === "pdf") {
              blob = await exportToMultiPagePdf(characterSets, formatOptions);
              if (!exportFilename.endsWith(".pdf")) {
                exportFilename = exportFilename.replace(/\.(png|pdf)$/, "") + ".pdf";
              }
            } else {
              blob = await exportToReferenceSheetZip(characterSets, formatOptions);
              if (!exportFilename.endsWith(".zip")) {
                exportFilename = exportFilename.replace(/\.(png|pdf)$/, "") + ".zip";
              }
            }
          } else {
            const cs = characterSets[0];
            const sheetOptions = {
              ...formatOptions.referenceSheetOptions,
              title: formatOptions.referenceSheetOptions.title || cs.metadata.name,
            };
            if (formatOptions.referenceSheetOptions.outputFormat === "pdf") {
              blob = await exportToReferenceSheetPdf(cs.characters, cs.config, sheetOptions);
              if (!exportFilename.endsWith(".pdf")) {
                exportFilename = exportFilename.replace(/\.(png|pdf)$/, "") + ".pdf";
              }
            } else {
              blob = await exportToReferenceSheet(cs.characters, cs.config, sheetOptions);
              if (!exportFilename.endsWith(".png")) {
                exportFilename = exportFilename.replace(/\.(png|pdf)$/, "") + ".png";
              }
            }
          }
          break;
        }

        default: {
          // TypeScript narrowing - this should never be reached
          const exhaustiveCheck: never = formatOptions;
          throw new Error(`Unsupported format: ${(exhaustiveCheck as FormatOptions).format}`);
        }
      }

      triggerDownload(blob, exportFilename);
      toast.success(`Exported ${roms.length} ROM${roms.length !== 1 ? "s" : ""}`);
      options?.onExportComplete?.();
    } catch (e) {
      console.error("Export failed:", e);
      toast.error(e instanceof Error ? e.message : "Failed to export");
    } finally {
      setExporting(false);
    }
  }, [roms, filename, formatOptions, toast, options, getCharacterSetsArray, getRomEntries]);

  const copyToClipboard = useCallback(async (): Promise<boolean> => {
    // Only applicable for source code format
    if (formatOptions.format !== "source-code") {
      return false;
    }

    try {
      const characterSets = getCharacterSetsArray();
      if (characterSets.length === 0) {
        toast.error("No ROMs loaded");
        return false;
      }

      const content =
        formatOptions.language === "c-header"
          ? exportToCombinedCHeader(characterSets, formatOptions)
          : exportToCombinedAssembly(characterSets, formatOptions);

      await navigator.clipboard.writeText(content);
      toast.success("Copied to clipboard");
      return true;
    } catch (e) {
      console.error("Copy failed:", e);
      toast.error("Failed to copy to clipboard");
      return false;
    }
  }, [formatOptions, toast, getCharacterSetsArray]);

  // Refresh from URL
  const refreshFromUrl = useCallback(async () => {
    const hash = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
    const fullState = parseWizardFullUrl(searchParams, hash);

    // Mark that we're updating from URL
    urlSyncRef.current.isUpdatingFromUrl = true;

    if (fullState.ids) {
      setSelectedRomIds(fullState.ids);
      await loadRomsFromIds(fullState.ids);
    }
    if (fullState.format) {
      setExportFormat(fullState.format);
    }
    if (fullState.step) {
      setCurrentStep(fullState.step);
    }
    if (fullState.source) {
      setSource(fullState.source);
    }
    if (fullState.filename) {
      setFilename(fullState.filename);
    }
    if (fullState.formatOptions) {
      setFormatOptions(fullState.formatOptions);
    }

    // Reset the flag after state updates complete
    requestAnimationFrame(() => {
      urlSyncRef.current.isUpdatingFromUrl = false;
    });
  }, [searchParams, loadRomsFromIds]);

  return {
    // Loading/error state
    loading,
    error,

    // Step navigation
    currentStep,
    stepLabels: WIZARD_STEP_LABELS,
    goNext,
    goBack,
    goToStep,
    canGoNext,
    canGoBack,

    // ROM selection
    selectedRomIds,
    roms,
    loadedCharacterSets,
    addRom,
    addRoms,
    removeRom,
    reorderRoms,
    clearRoms,

    // Format selection
    exportFormat,
    setExportFormat: handleSetExportFormat,

    // Format options
    formatOptions,
    updateFormatOptions,
    updateBinaryOptions,
    updateSourceCodeOptions,
    updatePngOptions,
    updateReferenceSheetOptions,
    updateJsonOptions,

    // Export
    filename,
    setFilename,
    exporting,
    executeExport,
    copyToClipboard,

    // Utility
    isMultiRom,
    totalSize,
    refreshFromUrl,

    // Navigation
    source,
    backNavigation,
  };
}
