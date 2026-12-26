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

import { formatCount } from "@/core/lib/utils/formatting";
import { readRawBinary, type RawBinary } from "@/tools/character-editor/lib/export/rawBinary";
import { createLogger } from "@/core/lib/log";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { copyText } from "@/core/lib/clipboard";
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
} from "@/tools/character-editor/lib/export/wizardTypes";
import {
  buildWizardUrl,
  parseWizardFullUrl,
  type WizardUrlFullState,
} from "@/tools/character-editor/lib/export/urlSerialization";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import {
  getDefaultCHeaderOptions,
  getDefaultAssemblyOptions,
  getDefaultPngOptions,
  getDefaultReferenceSheetOptions,
} from "@/tools/character-editor/lib/export/types";
import { bytesPerCharacter, CharacterSet } from "@/tools/character-editor/lib/types";
import { triggerDownload } from "@/core/lib/download";
import { buildRomExport, byteLayoutMismatch, byteLayoutOf, exportFilename, romExportProblem, sourceCodeText, toRomEntries, type ByteLayout, isZippedSplit } from "@/tools/character-editor/lib/export/buildRomExport";
import { calculateTotalSizeByMode } from "@/tools/character-editor/lib/export/multiModes";
import { isModeAvailable } from "@/tools/character-editor/lib/export/multiValidation";
import { errorMessage } from "@/core/lib/errors";
import { fileSlug } from "@/tools/character-editor/lib/export/names";

const log = createLogger("character-editor");

/** A file the wizard saved: the name it was saved under, and its size in bytes. */
export interface ExportedFile {
  filename: string;
  size: number;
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
  /** Whether the byte layout is settled for the chosen format; the options step applies the first ROM's chip's while it is not. */
  byteLayoutSettled: boolean;
  /** What to say when the chosen ROMs are stored with different byte layouts, or null. */
  byteLayoutMismatch: string | null;
  /**
   * The size to show, and what it is the size of: the file's for a binary, as
   * its layout builds it, and the ROMs' own bytes for a format whose file is
   * something else (an image, a source file).
   */
  sizeLine: { label: "File Size" | "ROM Data Size"; bytes: number };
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
  /**
   * The file last saved, for as long as the wizard would still make that
   * file: null once its ROMs or its options are others.
   */
  exported: ExportedFile | null;
  /** Records a file saved from the wizard's ROMs and options as they are: the agent's download, which saves it itself. */
  noteExported: (file: ExportedFile) => void;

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
function getDefaultFormatOptions(format: WizardExportFormat, romName: string = "", layout: ByteLayout = byteLayoutOf()): FormatOptions {
  switch (format) {
    case "binary":
      return {
        format: "binary",
        ...layout,
        layoutOptions: getDefaultLayoutOptions("pack"),
      };
    case "source-code":
      return {
        format: "source-code",
        language: "c-header",
        ...layout,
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
    // No table unless asked for: it says each glyph is the code of its place, which is not every ROM's order.
    case "psf":
      return { format: "psf", unicodeTable: false };
    // No name of its own: the font is named after its set until it is given one.
    case "bdf":
      return { format: "bdf", fontName: "" };
  }
}

/**
 * Generate a suggested filename based on ROMs and format
 */
export function generateFilename(roms: WizardRomEntry[], format: WizardExportFormat): string {
  if (roms.length === 0) return "export";

  /*
   * Two or three ROMs are named by their families, deduplicated.
   *
   * It used to join the first word of each name unconditionally, and every
   * TRS-80 character set begins "TRS-80" — so exporting three of them produced
   * `trs-80-trs-80-trs-80.bin`, which is longer than "multi" and says less. When
   * the families collapse to fewer names than there are ROMs, the count carries
   * the rest.
   */
  const families = [...new Set(roms.map((r) => fileSlug(r.name.split(/\s+/)[0], "-")))];

  const baseName =
    roms.length === 1
      ? fileSlug(roms[0].name, "-")
      : roms.length <= 3
        ? families.join("-") + (families.length < roms.length ? `-${roms.length}` : "")
        : `multi-rom-${roms.length}`;

  // With the extension of what the format builds as it starts: a reference sheet is a
  // PNG, and PNG sheets of several ROMs are a zip. It was ".pdf" for any sheet.
  return exportFilename(baseName, getDefaultFormatOptions(format), roms.length);
}

/**
 * Hook for managing export wizard state
 */
/** Whether a change of options sets the padding, the bit order or the byte order. */
const choosesByteLayout = (options: { padding?: unknown; bitDirection?: unknown; byteOrder?: unknown }) =>
  options.padding !== undefined || options.bitDirection !== undefined || options.byteOrder !== undefined;

export interface UseExportWizardOptions {
  /** Reads a raw binary by its file's id. Injected in tests; the wizard reads Files. */
  readBinary?: (id: string) => Promise<RawBinary | null>;
}

export function useExportWizard({ readBinary = readRawBinary }: UseExportWizardOptions = {}): UseExportWizardReturn {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const toast = useToast();
  // The two callbacks, not the object: the provider hands out a new object on
  // every render, and `loadRomsFromIds` is a dependency of the effects that
  // read the URL, which would run again each time a toast was shown.
  const { warning: warnMissing, error: reportUnreadable } = toast;
  const reportedSkipped = useRef("|");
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

  // Whether the byte layout (padding, bit order, byte order) is settled for the format chosen:
  // the first ROM's chip gave it, a link carried it, or it was chosen by hand or by an agent.
  // The options step applies the chip's layout while it is not. The step itself cannot know:
  // it is mounted afresh on every visit, and applied the chip's layout again each time.
  const [byteLayoutSettled, setByteLayoutSettled] = useState(false);
  const [firstRomSeen, setFirstRomSeen] = useState(roms[0]?.id);
  let layoutIsSettled = byteLayoutSettled;
  if (firstRomSeen !== roms[0]?.id) {
    setFirstRomSeen(roms[0]?.id);
    // Another ROM in first place is another chip; the ROMs arriving at all is not.
    if (firstRomSeen !== undefined) {
      setByteLayoutSettled(false);
      layoutIsSettled = false;
    }
  }

  // Until it is settled, the byte layout is the first ROM's own: the padding and bit order its
  // set is stored with. It was right padding and the top bit first whatever the set said, which
  // shifted the rows of every set stored the other way and narrower than its bytes.
  const firstSet = roms[0] ? loadedCharacterSets.get(roms[0].id) : undefined;
  const [layoutTakenFrom, setLayoutTakenFrom] = useState(firstSet);
  if (layoutTakenFrom !== firstSet) {
    setLayoutTakenFrom(firstSet);
    if (firstSet && !layoutIsSettled && (formatOptions.format === "binary" || formatOptions.format === "source-code")) {
      setFormatOptions({ ...formatOptions, ...byteLayoutOf(firstSet.config) });
    }
  }

  // A layout that the ROMs now chosen cannot take (interleaving with one left, say) goes back
  // to packing, as the mode list would no longer offer it. It stayed chosen, out of sight.
  const [layoutCheckedFor, setLayoutCheckedFor] = useState(roms);
  if (layoutCheckedFor !== roms) {
    setLayoutCheckedFor(roms);
    if (
      formatOptions.format === "binary" &&
      formatOptions.layoutOptions.mode !== "pack" &&
      !isModeAvailable(toRomEntries(roms, loadedCharacterSets), formatOptions.layoutOptions.mode).available
    ) {
      setFormatOptions({ ...formatOptions, layoutOptions: getDefaultLayoutOptions("pack") });
    }
  }

  // Source tracking for back navigation
  const [source, setSource] = useState<WizardSourceTool | undefined>(undefined);

  // Filename
  const [filename, setFilename] = useState("");
  // What was saved, with the ROMs and options it was saved from: said only while they are still the wizard's.
  const [saved, setSaved] = useState<{ file: ExportedFile; roms: WizardRomEntry[]; options: FormatOptions } | null>(null);

  // Derived state
  const isMultiRom = roms.length > 1;
  const totalSize = useMemo(() => roms.reduce((sum, rom) => sum + rom.size, 0), [roms]);
  const sizeLine = useMemo<UseExportWizardReturn["sizeLine"]>(() => {
    // A layout that cannot be built has no size; the options step says why it cannot.
    // Nor has a zip of a split ROM's sections one that is the ROM's.
    if (formatOptions.format !== "binary" || isZippedSplit(formatOptions) || romExportProblem(roms, loadedCharacterSets, formatOptions)) return { label: "ROM Data Size", bytes: totalSize };
    return { label: "File Size", bytes: calculateTotalSizeByMode(toRomEntries(roms, loadedCharacterSets), formatOptions.layoutOptions) };
  }, [roms, loadedCharacterSets, formatOptions, totalSize]);
  const layoutMismatch = useMemo(
    () => byteLayoutMismatch(roms.flatMap((rom) => loadedCharacterSets.get(rom.id)?.config ?? [])),
    [roms, loadedCharacterSets],
  );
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
      // What the link names and the library cannot give: said below, once
      // for the same ids. This runs again on every add and refresh.
      const gone: string[] = [];
      const unreadable: { id: string; error: unknown }[] = [];

      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        try {
          // A file that is not a character ROM is laid out as the bytes it holds. Asked first:
          // the library would read any file's bytes as a character set of the usual size.
          const raw = await readBinary(id);
          if (raw) {
            loadedRoms.push({ id, name: raw.name, characterCount: 0, size: raw.bytes.length, colorIndex: i, type: "raw-binary", bytes: raw.bytes });
            continue;
          }
          const characterSet = await getById(id, { rethrow: true });
          if (!characterSet) gone.push(id);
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
          log.error(`character set "${id}" could not be loaded for the export:`, e);
          unreadable.push({ id, error: e });
        }
      }

      setRoms(loadedRoms);
      setLoadedCharacterSets(loadedSets);

      // Skipped without a word, the export was simply smaller than the link.
      const skipped = [...gone, "|", ...unreadable.map((entry) => entry.id)].join(",");
      if (skipped !== reportedSkipped.current) {
        reportedSkipped.current = skipped;
        if (gone.length > 0) {
          warnMissing(
            gone.length === 1
              ? "1 character set in this link no longer exists."
              : `${gone.length} character sets in this link no longer exist.`,
          );
        }
        if (unreadable.length > 0) {
          const first = unreadable[0].error;
          const reason = first instanceof Error && first.message ? first.message : "the library could not be read.";
          reportUnreadable(
            `${formatCount(unreadable.length, "character set")} could not be read: ${reason}`,
          );
        }
      }

      // Update filename if not set
      if (!filename && loadedRoms.length > 0) {
        setFilename(generateFilename(loadedRoms, exportFormat));
      }
    },
    [getById, readBinary, filename, exportFormat, warnMissing, reportUnreadable],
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
            setByteLayoutSettled(true);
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
        setError(errorMessage(e, "Failed to initialize wizard"));
        urlSyncRef.current.isUpdatingFromUrl = false;
      } finally {
        setLoading(false);
      }
    }

    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryLoading]);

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
        setByteLayoutSettled(true);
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
    [selectedRomIds, roms.length, getById, toast],
  );

  const addRoms = useCallback(
    async (ids: string[]) => {
      const newIds = ids.filter((id) => !selectedRomIds.includes(id));
      if (newIds.length === 0) return;

      const allIds = [...selectedRomIds, ...newIds];
      setSelectedRomIds(allIds);

      await loadRomsFromIds(allIds);
      toast.success(`Added ${formatCount(newIds.length, "ROM")}`);
    },
    [selectedRomIds, loadRomsFromIds, toast],
  );

  const removeRom = useCallback(
    (id: string) => {
      const newIds = selectedRomIds.filter((romId) => romId !== id);
      setSelectedRomIds(newIds);

      // Update roms with re-indexed colors
      setRoms((prev) => prev.filter((rom) => rom.id !== id).map((rom, index) => ({ ...rom, colorIndex: index })));
      setLoadedCharacterSets((prev) => {
        const newMap = new Map(prev);
        newMap.delete(id);
        return newMap;
      });
    },
    [selectedRomIds],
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
    },
    [selectedRomIds],
  );

  const clearRoms = useCallback(() => {
    setSelectedRomIds([]);
    setRoms([]);
    setLoadedCharacterSets(new Map());
  }, []);

  // Format selection
  const handleSetExportFormat = useCallback(
    (format: WizardExportFormat) => {
      setExportFormat(format);
      const romName = roms.length > 0 ? roms[0].name : "";
      setFormatOptions(getDefaultFormatOptions(format, romName, byteLayoutOf(firstSet?.config)));
      setByteLayoutSettled(false);
      setFilename(generateFilename(roms, format));
    },
    [roms, firstSet],
  );

  // Format options updates
  const updateFormatOptions = useCallback((options: Partial<FormatOptions>) => {
    setFormatOptions((prev) => ({ ...prev, ...options }) as FormatOptions);
  }, []);

  const updateBinaryOptions = useCallback((options: Partial<BinaryFormatOptions>) => {
    if (choosesByteLayout(options)) setByteLayoutSettled(true);
    setFormatOptions((prev) => {
      if (prev.format !== "binary") return prev;
      return { ...prev, ...options };
    });
  }, []);

  const updateSourceCodeOptions = useCallback((options: Partial<SourceCodeFormatOptions>) => {
    if (choosesByteLayout(options)) setByteLayoutSettled(true);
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
        // A layout these ROMs cannot be built into holds the wizard at its options.
        return romExportProblem(roms, loadedCharacterSets, formatOptions) === null;
      case 4:
        return !!filename && !exporting;
      default:
        return false;
    }
  }, [currentStep, roms, loadedCharacterSets, formatOptions, exportFormat, filename, exporting]);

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

  // Export execution
  const executeExport = useCallback(async () => {
    if (roms.length === 0 || !filename) {
      toast.error("No ROMs selected or filename not set");
      return;
    }

    setExporting(true);

    try {
      const { blob, filename: exportFilename } = await buildRomExport(roms, loadedCharacterSets, formatOptions, filename);
      triggerDownload(blob, exportFilename);
      toast.success(`Exported ${formatCount(roms.length, "ROM")}`);
      setSaved({ file: { filename: exportFilename, size: blob.size }, roms, options: formatOptions });
    } catch (e) {
      log.error("the ROM export failed:", e);
      toast.error(errorMessage(e, "Failed to export"));
    } finally {
      setExporting(false);
    }
  }, [roms, loadedCharacterSets, filename, formatOptions, toast]);

  const noteExported = useCallback((file: ExportedFile) => setSaved({ file, roms, options: formatOptions }), [roms, formatOptions]);
  const exported = saved && saved.roms === roms && saved.options === formatOptions ? saved.file : null;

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

      const copied = await copyText(sourceCodeText(characterSets, formatOptions));
      if (!copied.ok) {
        toast.error(copied.message);
        return false;
      }
      toast.success("Copied to clipboard");
      return true;
    } catch (e) {
      log.error("the export could not be copied to the clipboard:", e);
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
      setByteLayoutSettled(true);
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
    byteLayoutSettled,
    byteLayoutMismatch: layoutMismatch,
    sizeLine,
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
    exported,
    noteExported,

    // Utility
    isMultiRom,
    totalSize,
    refreshFromUrl,

    // Navigation
    source,
    backNavigation,
  };
}
