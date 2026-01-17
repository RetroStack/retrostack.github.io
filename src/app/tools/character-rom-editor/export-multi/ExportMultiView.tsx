"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import { Tooltip } from "@/components/ui/Tooltip";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/components/ui/Modal";
import { NeonText } from "@/components/effects/NeonText";
import { CharacterPreview } from "@/components/character-editor/character/CharacterPreview";
import { BinaryFormatSection } from "@/components/character-editor/selectors/BinaryFormatSection";
import { useCharacterLibrary } from "@/hooks/character-editor/useCharacterLibrary";
import { useToast } from "@/hooks/useToast";
import {
  PaddingDirection,
  BitDirection,
  ByteOrder,
  bytesPerCharacter,
  Character,
  CharacterSetConfig,
  SerializedCharacterSet,
} from "@/lib/character-editor/types";
import { downloadBlob, deserializeCharacterSet, characterToBytes } from "@/lib/character-editor/import/binary";
import {
  RomEntry,
  MultiBinaryOptions,
  MultiArrangementOptions,
  MultiPreviewOptions,
  RomBlock,
  getDefaultBinaryOptions,
  getDefaultArrangementOptions,
  getDefaultPreviewOptions,
  getRomColor,
  calculateTotalSize,
  validateArrangementOptions,
  calculateRomBlocks,
  formatByteSize,
  generateMultiRomBinary,
  generateMultiRomFilename,
  createMultiRomBlob,
  FILLER_BYTE_PRESETS,
  generateSlotSizeOptions,
  needsFillerBytes,
  formatRomSelectionBits,
  formatRomSelectionBitsRange,
  getEffectiveSlotSize,
} from "@/lib/character-editor/exports/multi";

/**
 * Sortable ROM list item component
 */
interface SortableRomItemProps {
  rom: RomEntry;
  index: number;
  onRemove: (id: string) => void;
}

function SortableRomItem({ rom, index, onRemove }: SortableRomItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: rom.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`
        flex items-center gap-3 p-3 rounded-lg border transition-all
        ${
          isDragging
            ? "border-retro-cyan bg-retro-cyan/10 opacity-50"
            : "border-retro-grid/30 bg-retro-dark/50 hover:border-retro-grid/50"
        }
      `}
    >
      {/* Drag handle */}
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-gray-500 hover:text-gray-300"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </div>

      {/* Color indicator */}
      <div className="w-3 h-8 rounded-sm shrink-0" style={{ backgroundColor: rom.color }} title={`ROM ${index + 1}`} />

      {/* ROM info */}
      <div className="flex-1 min-w-0">
        <div className="text-sm text-gray-200 truncate">{rom.name}</div>
        <div className="text-xs text-gray-500">
          {rom.characters.length} chars &middot; {formatByteSize(rom.size)}
        </div>
      </div>

      {/* Remove button */}
      <button
        onClick={() => onRemove(rom.id)}
        className="p-1 text-gray-500 hover:text-red-400 transition-colors"
        title="Remove from export"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/**
 * Drag overlay component for the dragged item
 */
function DragOverlayRomItem({ rom }: { rom: RomEntry }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-retro-cyan bg-retro-navy shadow-lg">
      <div className="text-gray-500">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </div>
      <div className="w-3 h-8 rounded-sm shrink-0" style={{ backgroundColor: rom.color }} />
      <div className="flex-1 min-w-0">
        <div className="text-sm text-gray-200 truncate">{rom.name}</div>
        <div className="text-xs text-gray-500">
          {rom.characters.length} chars &middot; {formatByteSize(rom.size)}
        </div>
      </div>
    </div>
  );
}

/**
 * Binary layout preview component
 */
interface BinaryLayoutPreviewProps {
  blocks: RomBlock[];
  totalSize: number;
  totalRoms: number;
  slotSize: number;
  previewOptions: MultiPreviewOptions;
  onAddressFormatChange: (format: MultiPreviewOptions["addressFormat"]) => void;
  highlightedRomId: string | null;
  onBlockClick: (romId: string | null) => void;
  /** Whether we're in slot mode (fixed size) - affects display of selection bits */
  isSlotMode: boolean;
  /** Whether to invert address bits (for negative logic) */
  invertAddressBits: boolean;
}

function BinaryLayoutPreview({
  blocks,
  totalSize,
  totalRoms,
  slotSize,
  previewOptions,
  onAddressFormatChange,
  highlightedRomId,
  onBlockClick,
  isSlotMode,
  invertAddressBits,
}: BinaryLayoutPreviewProps) {
  if (blocks.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
          />
        </svg>
        <p className="text-sm">Add ROMs to see the binary layout</p>
      </div>
    );
  }

  // Get ROM selection bits info
  const selectionBitsRange = formatRomSelectionBitsRange(slotSize, totalRoms);

  // Minimum block height for readability
  const minBlockHeight = 40;

  return (
    <div className="space-y-3">
      {/* Address format selector - only in slot mode */}
      {isSlotMode && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-400">ROM Selection Format</span>
          <div className="flex gap-1">
            {(["dec", "bin"] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => onAddressFormatChange(fmt)}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  previewOptions.addressFormat === fmt
                    ? "bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50"
                    : "text-gray-400 hover:text-gray-300 border border-transparent"
                }`}
              >
                {fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mode indicator for pack mode */}
      {!isSlotMode && <div className="text-xs text-gray-500 italic">Pack mode: ROMs concatenated sequentially</div>}

      {/* Block diagram - proportional sizing */}
      <div className="bg-black/30 rounded-lg p-3 space-y-1">
        {blocks.map((block, index) => {
          const isHighlighted = block.rom?.id === highlightedRomId;
          // Calculate height proportionally - use percentage of base height, with minimum
          const sizePercent = (block.size / totalSize) * 100;
          const blockHeight = Math.max(sizePercent * 2.5, minBlockHeight); // 2.5px per percent = 250px for 100%

          return (
            <div
              key={`${block.startAddress}-${index}`}
              className={`
                relative rounded border transition-all cursor-pointer
                ${
                  block.isFiller
                    ? "border-dashed border-gray-600"
                    : isHighlighted
                    ? "border-retro-cyan ring-1 ring-retro-cyan"
                    : "border-transparent hover:border-gray-500"
                }
              `}
              style={{
                height: `${blockHeight}px`,
                background: block.isFiller
                  ? `repeating-linear-gradient(
                      45deg,
                      ${block.color}20,
                      ${block.color}20 4px,
                      transparent 4px,
                      transparent 8px
                    )`
                  : `${block.color}30`,
              }}
              onClick={() => onBlockClick(block.rom?.id ?? null)}
            >
              {/* Color bar on left */}
              {!block.isFiller && (
                <div
                  className="absolute left-0 top-0 bottom-0 w-1 rounded-l"
                  style={{ backgroundColor: block.color }}
                />
              )}

              {/* Content */}
              <div className="flex items-center justify-between px-3 py-1 ml-1 h-full">
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm font-medium truncate ${
                      block.isFiller ? "text-gray-500 italic" : "text-gray-200"
                    }`}
                  >
                    {block.label}
                  </div>
                  <div className="text-xs text-gray-500">{formatByteSize(block.size)}</div>
                </div>
                {/* Show ROM selection bits for non-filler blocks - only in slot mode */}
                {isSlotMode && !block.isFiller && (
                  <div className="text-right text-xs font-mono text-gray-400">
                    <div>
                      {formatRomSelectionBits(
                        block.selectionIndex,
                        totalRoms,
                        previewOptions.addressFormat,
                        invertAddressBits,
                      )}
                    </div>
                    <div className="text-[10px] text-gray-500">ROM {block.romIndex + 1}</div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ROM selection info - only in slot mode */}
      {isSlotMode && selectionBitsRange && (
        <div className="flex justify-between items-center text-xs">
          <span className="text-gray-400">ROM Selection</span>
          <span className="font-mono text-gray-300">{selectionBitsRange}</span>
        </div>
      )}

      {/* Total size */}
      <div className="flex justify-between items-center pt-2 border-t border-retro-grid/30">
        <span className="text-xs text-gray-400">Total Size</span>
        <span className="text-sm font-mono text-retro-cyan">{formatByteSize(totalSize)}</span>
      </div>
    </div>
  );
}

/**
 * Modal for adding additional ROMs from the library
 */
interface AddRomsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddRoms: (characterSetIds: string[]) => void;
  excludeIds: string[];
}

// Helper to get preview data from serialized character set
function useCharacterPreviewData(serialized: SerializedCharacterSet): {
  characters: Character[];
  config: CharacterSetConfig;
} {
  return useMemo(() => {
    try {
      const deserialized = deserializeCharacterSet(serialized);
      return {
        characters: deserialized.characters,
        config: deserialized.config,
      };
    } catch {
      return { characters: [], config: serialized.config };
    }
  }, [serialized]);
}

function AddRomsModal({ isOpen, onClose, onAddRoms, excludeIds }: AddRomsModalProps) {
  const { characterSets, loading } = useCharacterLibrary();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");

  // Filter out already-added ROMs and apply search
  const availableSets = useMemo(() => {
    return characterSets.filter((set) => {
      // Exclude already-added ROMs
      if (excludeIds.includes(set.metadata.id)) return false;

      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          set.metadata.name.toLowerCase().includes(query) ||
          set.metadata.description?.toLowerCase().includes(query) ||
          set.metadata.manufacturer?.toLowerCase().includes(query) ||
          set.metadata.system?.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }, [characterSets, excludeIds, searchQuery]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  }, []);

  const handleConfirm = useCallback(() => {
    onAddRoms(Array.from(selectedIds));
    setSelectedIds(new Set());
    setSearchQuery("");
    onClose();
  }, [selectedIds, onAddRoms, onClose]);

  const handleClose = useCallback(() => {
    setSelectedIds(new Set());
    setSearchQuery("");
    onClose();
  }, [onClose]);

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="2xl" maxHeight="80vh" ariaLabel="Add ROMs from library">
      <ModalHeader onClose={handleClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Add ROMs from Library</h2>
      </ModalHeader>

      {/* Search */}
      <div className="px-4 py-3 border-b border-retro-grid/30">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search character sets..."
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
        {selectedIds.size > 0 && (
          <p className="text-xs text-retro-cyan mt-2">
            {selectedIds.size} ROM{selectedIds.size !== 1 ? "s" : ""} selected
          </p>
        )}
      </div>

      <ModalContent scrollable className="p-4">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-8 h-8 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
          </div>
        ) : availableSets.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {searchQuery
              ? "No character sets match your search"
              : excludeIds.length > 0
              ? "All character sets have been added"
              : "No character sets available"}
          </div>
        ) : (
          <div className="grid gap-2">
            {availableSets.map((set) => (
              <AddRomsListItem
                key={set.metadata.id}
                characterSet={set}
                isSelected={selectedIds.has(set.metadata.id)}
                onToggle={() => handleToggleSelect(set.metadata.id)}
              />
            ))}
          </div>
        )}
      </ModalContent>

      <ModalActions
        onCancel={handleClose}
        onConfirm={handleConfirm}
        cancelLabel="Cancel"
        confirmLabel={`Add ${selectedIds.size} ROM${selectedIds.size !== 1 ? "s" : ""}`}
        confirmDisabled={selectedIds.size === 0}
        confirmVariant="cyan"
      />
    </Modal>
  );
}

/**
 * List item for AddRomsModal - separate component to use hooks properly
 */
interface AddRomsListItemProps {
  characterSet: SerializedCharacterSet;
  isSelected: boolean;
  onToggle: () => void;
}

function AddRomsListItem({ characterSet, isSelected, onToggle }: AddRomsListItemProps) {
  // Deserialize for preview
  const { characters, config } = useCharacterPreviewData(characterSet);
  const size = characters.length * bytesPerCharacter(config);

  return (
    <button
      onClick={onToggle}
      className={`
        w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors
        ${
          isSelected
            ? "border-retro-cyan bg-retro-cyan/10"
            : "border-retro-grid/30 hover:border-retro-grid/50 hover:bg-retro-navy/30"
        }
      `}
    >
      {/* Checkbox */}
      <div
        className={`
        w-5 h-5 rounded border flex-shrink-0 flex items-center justify-center
        ${isSelected ? "border-retro-cyan bg-retro-cyan text-black" : "border-gray-500"}
      `}
      >
        {isSelected && (
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
          </svg>
        )}
      </div>

      {/* Mini preview */}
      <div className="w-10 h-10 bg-black/50 rounded flex-shrink-0 p-1 flex items-center justify-center">
        <CharacterPreview characters={characters.slice(0, 16)} config={config} maxWidth={32} maxHeight={32} />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm text-white truncate">{characterSet.metadata.name}</span>
          {characterSet.metadata.isBuiltIn && (
            <span className="px-1.5 py-0.5 text-[10px] bg-retro-purple/30 text-retro-pink rounded">Built-in</span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
          <span>{characters.length} chars</span>
          <span>·</span>
          <span>{formatByteSize(size)}</span>
          {characterSet.metadata.manufacturer && (
            <>
              <span>·</span>
              <span className="truncate">{characterSet.metadata.manufacturer}</span>
            </>
          )}
        </div>
      </div>
    </button>
  );
}

/**
 * Multi-ROM Export View
 */
export function ExportMultiView() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const toast = useToast();
  const { getById, loading: libraryLoading } = useCharacterLibrary();

  // Helper to update URL with current ROM IDs without adding history
  const updateUrlWithRomIds = useCallback(
    (romEntries: RomEntry[]) => {
      const ids = romEntries.map((r) => r.characterSetId).join(",");
      const newUrl = ids ? `${pathname}?ids=${ids}` : pathname;
      window.history.replaceState(null, "", newUrl);
    },
    [pathname],
  );

  // Loading and error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // ROM list state
  const [roms, setRoms] = useState<RomEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [highlightedRomId, setHighlightedRomId] = useState<string | null>(null);

  // Binary format options
  const [binaryOptions, setBinaryOptions] = useState<MultiBinaryOptions>(getDefaultBinaryOptions());

  // Arrangement options
  const [arrangementOptions, setArrangementOptions] = useState<MultiArrangementOptions>(getDefaultArrangementOptions());

  // Preview options
  const [previewOptions, setPreviewOptions] = useState<MultiPreviewOptions>(getDefaultPreviewOptions());

  // Filename
  const [filename, setFilename] = useState("");

  // Custom filler byte state - track custom mode separately
  const [useCustomFiller, setUseCustomFiller] = useState(false);
  const [customFillerInput, setCustomFillerInput] = useState("00");

  // Add ROMs modal
  const [showAddRomsModal, setShowAddRomsModal] = useState(false);

  // Sensors for drag-and-drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Load ROMs from query params
  useEffect(() => {
    async function loadRoms() {
      const idsParam = searchParams.get("ids");
      if (!idsParam) {
        setError("No character sets selected");
        setLoading(false);
        return;
      }

      const ids = idsParam.split(",").filter(Boolean);
      if (ids.length === 0) {
        setError("No character sets selected");
        setLoading(false);
        return;
      }

      try {
        const loadedRoms: RomEntry[] = [];
        let colorIndex = 0;

        for (const id of ids) {
          const characterSet = await getById(id);
          if (characterSet) {
            const size = characterSet.characters.length * bytesPerCharacter(characterSet.config);
            loadedRoms.push({
              id: `rom-${characterSet.metadata.id}-${Date.now()}-${colorIndex}`,
              characterSetId: characterSet.metadata.id,
              name: characterSet.metadata.name,
              characters: characterSet.characters,
              config: characterSet.config,
              size,
              color: getRomColor(colorIndex),
            });
            colorIndex++;
          }
        }

        if (loadedRoms.length === 0) {
          setError("No valid character sets found");
        } else {
          setRoms(loadedRoms);
          setFilename(generateMultiRomFilename(loadedRoms));
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load character sets");
      } finally {
        setLoading(false);
      }
    }

    if (!libraryLoading) {
      loadRoms();
    }
  }, [searchParams, getById, libraryLoading]);

  // Update filename when ROMs change
  useEffect(() => {
    if (roms.length > 0 && !filename) {
      setFilename(generateMultiRomFilename(roms));
    }
  }, [roms, filename]);

  // Get active ROM for drag overlay
  const activeRom = useMemo(() => {
    if (!activeId) return null;
    return roms.find((r) => r.id === activeId) ?? null;
  }, [activeId, roms]);

  // Calculate ROM blocks for preview
  const romBlocks = useMemo(() => calculateRomBlocks(roms, arrangementOptions), [roms, arrangementOptions]);

  // Calculate total size
  const totalSize = useMemo(() => calculateTotalSize(roms, arrangementOptions), [roms, arrangementOptions]);

  // Validate arrangement
  const validationError = useMemo(
    () => validateArrangementOptions(roms, arrangementOptions),
    [roms, arrangementOptions],
  );

  // ROM IDs for sortable context
  const romIds = useMemo(() => roms.map((r) => r.id), [roms]);

  // Dynamic slot size options based on largest ROM
  const slotSizeOptions = useMemo(() => generateSlotSizeOptions(roms), [roms]);

  // Calculate effective slot size for display
  const effectiveSlotSize = useMemo(() => getEffectiveSlotSize(roms, arrangementOptions), [roms, arrangementOptions]);

  // Whether filler byte option should be shown
  const showFillerByteOption = useMemo(() => needsFillerBytes(roms, arrangementOptions), [roms, arrangementOptions]);

  // Bit layout preview - show first row of first character from first ROM
  const bitLayout = useMemo(() => {
    if (roms.length === 0 || roms[0].characters.length === 0) return null;

    const firstRom = roms[0];
    const firstChar = firstRom.characters[0];
    const config: CharacterSetConfig = {
      ...firstRom.config,
      padding: binaryOptions.padding,
      bitDirection: binaryOptions.bitDirection,
      byteOrder: binaryOptions.byteOrder,
    };

    // Get bytes for first character
    const bytes = characterToBytes(firstChar, config);
    const bpl = Math.ceil(config.width / 8);
    const rowBytes = Array.from(bytes.slice(0, bpl));

    // Build bits string
    const bits = rowBytes.map((b) => b.toString(2).padStart(8, "0")).join("");
    const hex = rowBytes.map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" ");

    // Calculate padding pattern
    const totalBits = bpl * 8;
    const paddingBits = totalBits - config.width;
    let paddingPattern = "";
    if (config.padding === "left") {
      paddingPattern = "P".repeat(paddingBits) + "D".repeat(config.width);
    } else {
      paddingPattern = "D".repeat(config.width) + "P".repeat(paddingBits);
    }

    return { bits, hex, padding: paddingPattern };
  }, [roms, binaryOptions.padding, binaryOptions.bitDirection, binaryOptions.byteOrder]);

  // Auto-update slot size when ROMs change and current size is below minimum
  useEffect(() => {
    if (roms.length > 0 && slotSizeOptions.length > 0) {
      const minSlotSize = slotSizeOptions[0].value;
      if (arrangementOptions.fixedSlotSize < minSlotSize) {
        setArrangementOptions((prev) => ({
          ...prev,
          fixedSlotSize: minSlotSize,
        }));
      }
    }
  }, [roms, slotSizeOptions, arrangementOptions.fixedSlotSize]);

  // Handlers
  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    setActiveId(null);

    if (over && active.id !== over.id) {
      setRoms((prev) => {
        const oldIndex = prev.findIndex((r) => r.id === active.id);
        const newIndex = prev.findIndex((r) => r.id === over.id);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  }, []);

  const handleRemoveRom = useCallback(
    (id: string) => {
      setRoms((prev) => {
        const filtered = prev.filter((r) => r.id !== id);
        // Re-assign colors to maintain order
        const updated = filtered.map((r, index) => ({
          ...r,
          color: getRomColor(index),
        }));
        // Update URL without adding history entry
        updateUrlWithRomIds(updated);
        return updated;
      });
    },
    [updateUrlWithRomIds],
  );

  const handlePaddingChange = useCallback((padding: PaddingDirection) => {
    setBinaryOptions((prev) => ({ ...prev, padding }));
  }, []);

  const handleBitDirectionChange = useCallback((bitDirection: BitDirection) => {
    setBinaryOptions((prev) => ({ ...prev, bitDirection }));
  }, []);

  const handleByteOrderChange = useCallback((byteOrder: ByteOrder) => {
    setBinaryOptions((prev) => ({ ...prev, byteOrder }));
  }, []);

  const handleUseFixedSizeChange = useCallback((useFixedSize: boolean) => {
    setArrangementOptions((prev) => ({ ...prev, useFixedSize }));
  }, []);

  const handleFixedSlotSizeChange = useCallback((fixedSlotSize: number) => {
    setArrangementOptions((prev) => ({ ...prev, fixedSlotSize }));
  }, []);

  const handleFillerPresetChange = useCallback(
    (value: number) => {
      if (value === -1) {
        // Custom selected - enable custom mode but keep current filler value
        setUseCustomFiller(true);
        setCustomFillerInput(arrangementOptions.fillerByte.toString(16).padStart(2, "0").toUpperCase());
      } else {
        // Preset selected
        setUseCustomFiller(false);
        setArrangementOptions((prev) => ({ ...prev, fillerByte: value }));
      }
    },
    [arrangementOptions.fillerByte],
  );

  const handleCustomFillerInput = useCallback((input: string) => {
    const cleaned = input
      .replace(/[^0-9a-fA-F]/g, "")
      .slice(0, 2)
      .toUpperCase();
    setCustomFillerInput(cleaned);
    const parsed = parseInt(cleaned || "0", 16);
    if (!isNaN(parsed) && parsed >= 0 && parsed <= 255) {
      setArrangementOptions((prev) => ({ ...prev, fillerByte: parsed }));
    }
  }, []);

  const handleAddressingDirectionChange = useCallback((addressingDirection: "lsb" | "msb") => {
    setArrangementOptions((prev) => ({ ...prev, addressingDirection }));
  }, []);

  const handleInvertAddressBitsChange = useCallback((invertAddressBits: boolean) => {
    setArrangementOptions((prev) => ({ ...prev, invertAddressBits }));
  }, []);

  const handleAddressFormatChange = useCallback((addressFormat: MultiPreviewOptions["addressFormat"]) => {
    setPreviewOptions((prev) => ({ ...prev, addressFormat }));
  }, []);

  const handleBlockClick = useCallback((romId: string | null) => {
    setHighlightedRomId((prev) => (prev === romId ? null : romId));
  }, []);

  const handleAddRoms = useCallback(
    async (characterSetIds: string[]) => {
      const newRoms: RomEntry[] = [];
      let colorIndex = roms.length;

      for (const id of characterSetIds) {
        const characterSet = await getById(id);
        if (characterSet) {
          const size = characterSet.characters.length * bytesPerCharacter(characterSet.config);
          newRoms.push({
            id: `rom-${characterSet.metadata.id}-${Date.now()}-${colorIndex}`,
            characterSetId: characterSet.metadata.id,
            name: characterSet.metadata.name,
            characters: characterSet.characters,
            config: characterSet.config,
            size,
            color: getRomColor(colorIndex),
          });
          colorIndex++;
        }
      }

      if (newRoms.length > 0) {
        setRoms((prev) => {
          const updated = [...prev, ...newRoms];
          // Update URL without adding history entry
          updateUrlWithRomIds(updated);
          return updated;
        });
        toast.success(`Added ${newRoms.length} ROM${newRoms.length !== 1 ? "s" : ""}`);
      }
    },
    [roms.length, getById, toast, updateUrlWithRomIds],
  );

  const handleExport = useCallback(async () => {
    if (roms.length === 0) {
      toast.error("No ROMs to export");
      return;
    }

    if (validationError) {
      toast.error(validationError);
      return;
    }

    setExporting(true);

    try {
      const binary = generateMultiRomBinary(roms, binaryOptions, arrangementOptions);
      const blob = createMultiRomBlob(binary);
      const exportFilename = filename.endsWith(".bin") ? filename : `${filename}.bin`;
      downloadBlob(blob, exportFilename);
      toast.success(`Exported ${roms.length} ROMs (${formatByteSize(binary.length)})`);
    } catch (e) {
      console.error("Export failed:", e);
      toast.error("Failed to export ROMs");
    } finally {
      setExporting(false);
    }
  }, [roms, binaryOptions, arrangementOptions, filename, validationError, toast]);

  // Determine max character width for byte order visibility
  const maxCharacterWidth = useMemo(() => Math.max(...roms.map((r) => r.config.width), 8), [roms]);

  if (loading || libraryLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-retro-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-400">Loading character sets...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col safe-top">
        <Header />
        <main className="flex-1 flex items-center justify-center bg-retro-dark">
          <div className="flex flex-col items-center gap-4 text-center">
            <svg className="w-16 h-16 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <h2 className="text-lg font-medium text-red-400">{error}</h2>
            <Link
              href="/tools/character-rom-editor"
              className="text-sm text-retro-cyan hover:text-retro-pink transition-colors"
            >
              Back to Library
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container>
          {/* Page header */}
          <div className="mb-8">
            <Link
              href="/tools/character-rom-editor"
              className="text-xs text-gray-500 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Library
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">Export Multiple ROMs</NeonText>
            </h1>
            <p className="text-sm text-gray-400 mt-2">
              Combine {roms.length} character set{roms.length !== 1 ? "s" : ""} into a single binary file
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Left: ROM list */}
            <div className="lg:col-span-1">
              <h2 className="text-sm font-medium text-gray-300 mb-4">ROM Sequence</h2>

              <div className="card-retro p-4">
                {roms.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    <p className="text-sm">No ROMs selected</p>
                    <Link
                      href="/tools/character-rom-editor"
                      className="text-xs text-retro-cyan hover:text-retro-pink mt-2 inline-block"
                    >
                      Select ROMs from library
                    </Link>
                  </div>
                ) : (
                  <>
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                    >
                      <SortableContext items={romIds} strategy={verticalListSortingStrategy}>
                        <div className="space-y-2">
                          {roms.map((rom, index) => (
                            <SortableRomItem key={rom.id} rom={rom} index={index} onRemove={handleRemoveRom} />
                          ))}
                        </div>
                      </SortableContext>

                      <DragOverlay>{activeRom && <DragOverlayRomItem rom={activeRom} />}</DragOverlay>
                    </DndContext>

                    {/* Add ROM button */}
                    <button
                      onClick={() => setShowAddRomsModal(true)}
                      className="w-full mt-3 py-2 border border-dashed border-retro-grid/50 rounded text-sm text-gray-400 hover:text-retro-cyan hover:border-retro-cyan transition-colors flex items-center justify-center gap-1"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add ROM
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Center: Options */}
            <div className="lg:col-span-1">
              <h2 className="text-sm font-medium text-gray-300 mb-4">Options</h2>
              <div className="card-retro p-4 space-y-6">
                {/* Filename */}
                <div>
                  <label htmlFor="filename" className="block text-xs font-medium text-gray-400 mb-1">
                    Filename
                  </label>
                  <input
                    type="text"
                    id="filename"
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
                    placeholder="multi-rom.bin"
                  />
                </div>

                {/* Binary format section */}
                <BinaryFormatSection
                  padding={binaryOptions.padding}
                  bitDirection={binaryOptions.bitDirection}
                  byteOrder={binaryOptions.byteOrder}
                  onPaddingChange={handlePaddingChange}
                  onBitDirectionChange={handleBitDirectionChange}
                  onByteOrderChange={handleByteOrderChange}
                  characterWidth={maxCharacterWidth}
                />

                {/* Bit layout preview */}
                {bitLayout && (
                  <div className="bg-retro-navy/50 rounded-lg p-3 border border-retro-grid/30">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">Byte Layout</span>
                        <span className="text-xs font-mono text-retro-cyan">{bitLayout.hex}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px]">
                        <span className="flex items-center gap-1">
                          <span className="text-retro-cyan font-mono">D</span>
                          <span className="text-gray-500">= Data</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="text-retro-amber font-mono">P</span>
                          <span className="text-gray-500">= Padding</span>
                        </span>
                      </div>
                      <div className="bg-black/30 rounded p-2 font-mono text-sm tracking-wider text-center">
                        {/* Direction arrow */}
                        <div className="flex items-center justify-center text-retro-pink mb-1">
                          <svg
                            className="w-full h-3 max-w-[120px]"
                            viewBox="0 0 80 12"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          >
                            <line x1="4" y1="6" x2="76" y2="6" />
                            <polyline
                              points={binaryOptions.bitDirection === "msb" ? "70,2 76,6 70,10" : "10,2 4,6 10,10"}
                            />
                          </svg>
                        </div>
                        {/* Bit pattern (D/P) */}
                        <div>
                          {bitLayout.padding.split("").map((char, i) => (
                            <span key={i} className={char === "D" ? "text-retro-cyan" : "text-retro-amber"}>
                              {char}
                            </span>
                          ))}
                        </div>
                        {/* Actual bit values */}
                        <div className="mt-1">
                          {bitLayout.bits.split("").map((bit, i) => (
                            <span
                              key={i}
                              className={bitLayout.padding[i] === "D" ? "text-retro-cyan" : "text-retro-amber"}
                            >
                              {bit}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Arrangement options */}
                <div className="border-t border-retro-grid/30 pt-4">
                  <h3 className="text-xs font-medium text-gray-400 mb-3">Arrangement</h3>

                  {/* Mode selection - Pack vs Slot */}
                  <div className="space-y-3">
                    <div>
                      <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
                        Layout Mode
                        <Tooltip
                          content={
                            <div className="space-y-1">
                              <div>
                                <strong>Pack:</strong> Sequential concatenation without padding or addressing
                              </div>
                              <div>
                                <strong>Slot:</strong> Fixed-size slots with filler bytes for address-based ROM
                                selection
                              </div>
                            </div>
                          }
                          position="top"
                        >
                          <span className="cursor-help text-gray-500 hover:text-gray-300">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                              />
                            </svg>
                          </span>
                        </Tooltip>
                      </label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUseFixedSizeChange(false)}
                          className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                            !arrangementOptions.useFixedSize
                              ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                              : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                          }`}
                        >
                          Pack
                        </button>
                        <button
                          onClick={() => handleUseFixedSizeChange(true)}
                          className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                            arrangementOptions.useFixedSize
                              ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                              : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                          }`}
                        >
                          Slot
                        </button>
                      </div>
                    </div>

                    {/* Slot mode options */}
                    {arrangementOptions.useFixedSize && (
                      <div>
                        <label className="block text-xs text-gray-400 mb-1.5">Slot Size</label>
                        <SingleSelectDropdown
                          options={slotSizeOptions}
                          value={arrangementOptions.fixedSlotSize}
                          onChange={handleFixedSlotSizeChange}
                          ariaLabel="Fixed slot size"
                        />
                        {validationError && <p className="text-xs text-red-400 mt-1">{validationError}</p>}
                      </div>
                    )}

                    {/* Filler byte selector - only show when there's actually fill space */}
                    {showFillerByteOption && (
                      <div>
                        <label className="block text-xs text-gray-400 mb-1.5">Filler Byte</label>
                        <div className="flex gap-2">
                          <div className="flex-1">
                            <SingleSelectDropdown
                              options={[
                                ...FILLER_BYTE_PRESETS.map((p) => ({ value: p.value, label: p.label })),
                                { value: -1, label: "Custom..." },
                              ]}
                              value={useCustomFiller ? -1 : arrangementOptions.fillerByte}
                              onChange={handleFillerPresetChange}
                              ariaLabel="Filler byte"
                            />
                          </div>
                          {useCustomFiller && (
                            <div className="w-20">
                              <div className="flex items-center">
                                <span className="text-xs text-gray-500 mr-1">$</span>
                                <input
                                  type="text"
                                  value={customFillerInput}
                                  onChange={(e) => handleCustomFillerInput(e.target.value)}
                                  maxLength={2}
                                  className="w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono focus:outline-none focus:border-retro-cyan"
                                  placeholder="00"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Addressing direction - only in slot mode */}
                    {arrangementOptions.useFixedSize && (
                      <div>
                        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
                          Addressing Direction
                          <Tooltip
                            content={
                              <div className="space-y-1">
                                <div>
                                  <strong>LSB:</strong> ROM 1 at lowest address, ROM N at highest
                                </div>
                                <div>
                                  <strong>MSB:</strong> ROM 1 at highest address, ROM N at lowest
                                </div>
                              </div>
                            }
                            position="top"
                          >
                            <span className="cursor-help text-gray-500 hover:text-gray-300">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                            </span>
                          </Tooltip>
                        </label>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAddressingDirectionChange("lsb")}
                            className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                              arrangementOptions.addressingDirection === "lsb"
                                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                                : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                            }`}
                          >
                            LSB
                          </button>
                          <button
                            onClick={() => handleAddressingDirectionChange("msb")}
                            className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                              arrangementOptions.addressingDirection === "msb"
                                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                                : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                            }`}
                          >
                            MSB
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Invert address bits - only in slot mode */}
                    {arrangementOptions.useFixedSize && (
                      <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                        <ToggleSwitch
                          checked={arrangementOptions.invertAddressBits}
                          onChange={handleInvertAddressBitsChange}
                        />
                        <span className="flex items-center gap-1">
                          Invert address bits
                          <Tooltip content="For negative logic (active-low, pull-down addressing)" position="top">
                            <span className="cursor-help text-gray-500 hover:text-gray-300">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                            </span>
                          </Tooltip>
                        </span>
                      </label>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Preview */}
            <div className="lg:col-span-1">
              <h2 className="text-sm font-medium text-gray-300 mb-4">Binary Layout Preview</h2>
              <div className="card-retro p-4">
                <BinaryLayoutPreview
                  blocks={romBlocks}
                  totalSize={totalSize}
                  totalRoms={roms.length}
                  slotSize={effectiveSlotSize}
                  previewOptions={previewOptions}
                  onAddressFormatChange={handleAddressFormatChange}
                  highlightedRomId={highlightedRomId}
                  onBlockClick={handleBlockClick}
                  isSlotMode={arrangementOptions.useFixedSize}
                  invertAddressBits={arrangementOptions.invertAddressBits}
                />
              </div>
            </div>
          </div>

          {/* Download button - disconnected below the form */}
          <div className="mt-8 flex justify-end">
            <Button
              onClick={handleExport}
              variant="amber"
              size="lg"
              disabled={exporting || roms.length === 0 || !!validationError}
            >
              {exporting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                  Exporting...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  Download
                </>
              )}
            </Button>
          </div>
        </Container>
      </main>

      <Footer />

      {/* Add ROMs Modal */}
      <AddRomsModal
        isOpen={showAddRomsModal}
        onClose={() => setShowAddRomsModal(false)}
        onAddRoms={handleAddRoms}
        excludeIds={roms.map((r) => r.characterSetId)}
      />
    </div>
  );
}
