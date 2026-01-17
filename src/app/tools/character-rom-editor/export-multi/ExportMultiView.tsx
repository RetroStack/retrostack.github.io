"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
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
import { NeonText } from "@/components/effects/NeonText";
import { CharacterPreview } from "@/components/character-editor/character/CharacterPreview";
import { BinaryFormatSection } from "@/components/character-editor/selectors/BinaryFormatSection";
import { useCharacterLibrary } from "@/hooks/character-editor/useCharacterLibrary";
import { useToast } from "@/hooks/useToast";
import { PaddingDirection, BitDirection, ByteOrder, bytesPerCharacter } from "@/lib/character-editor/types";
import { downloadBlob } from "@/lib/character-editor/import/binary";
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
  formatAddress,
  formatByteSize,
  generateMultiRomBinary,
  generateMultiRomFilename,
  createMultiRomBlob,
  FIXED_SIZE_PRESETS,
  FILLER_BYTE_PRESETS,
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
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: rom.id });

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
        ${isDragging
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
      <div
        className="w-3 h-10 rounded-sm shrink-0"
        style={{ backgroundColor: rom.color }}
        title={`ROM ${index + 1}`}
      />

      {/* ROM preview */}
      <div className="shrink-0 border border-retro-grid/30 rounded overflow-hidden">
        <CharacterPreview
          characters={rom.characters}
          config={rom.config}
          maxCharacters={8}
          maxWidth={64}
          maxHeight={32}
          scale={2}
          forceColumns={8}
        />
      </div>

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
      <div
        className="w-3 h-10 rounded-sm shrink-0"
        style={{ backgroundColor: rom.color }}
      />
      <div className="shrink-0 border border-retro-grid/30 rounded overflow-hidden">
        <CharacterPreview
          characters={rom.characters}
          config={rom.config}
          maxCharacters={8}
          maxWidth={64}
          maxHeight={32}
          scale={2}
          forceColumns={8}
        />
      </div>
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
  previewOptions: MultiPreviewOptions;
  onAddressFormatChange: (format: MultiPreviewOptions["addressFormat"]) => void;
  highlightedRomId: string | null;
  onBlockClick: (romId: string | null) => void;
}

function BinaryLayoutPreview({
  blocks,
  totalSize,
  previewOptions,
  onAddressFormatChange,
  highlightedRomId,
  onBlockClick,
}: BinaryLayoutPreviewProps) {
  if (blocks.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
        </svg>
        <p className="text-sm">Add ROMs to see the binary layout</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Address format selector */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">Address Format</span>
        <div className="flex gap-1">
          {(["hex", "dec", "oct", "bin"] as const).map((fmt) => (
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

      {/* Block diagram */}
      <div className="bg-black/30 rounded-lg p-3 space-y-1">
        {blocks.map((block, index) => {
          const isHighlighted = block.rom?.id === highlightedRomId;
          const heightPercent = Math.max((block.size / totalSize) * 100, 8); // min 8% for visibility

          return (
            <div
              key={`${block.startAddress}-${index}`}
              className={`
                relative rounded border transition-all cursor-pointer
                ${block.isFiller
                  ? "border-dashed border-gray-600"
                  : isHighlighted
                    ? "border-retro-cyan ring-1 ring-retro-cyan"
                    : "border-transparent hover:border-gray-500"
                }
              `}
              style={{
                minHeight: `${Math.max(heightPercent * 2, 40)}px`,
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
              <div className="flex items-center justify-between px-3 py-2 ml-1">
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm font-medium truncate ${
                      block.isFiller ? "text-gray-500 italic" : "text-gray-200"
                    }`}
                  >
                    {block.label}
                  </div>
                  <div className="text-xs text-gray-500">
                    {formatByteSize(block.size)}
                  </div>
                </div>
                <div className="text-right text-xs font-mono text-gray-400">
                  <div>{formatAddress(block.startAddress, previewOptions.addressFormat)}</div>
                  <div>{formatAddress(block.endAddress - 1, previewOptions.addressFormat)}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Total size */}
      <div className="flex justify-between items-center pt-2 border-t border-retro-grid/30">
        <span className="text-xs text-gray-400">Total Size</span>
        <span className="text-sm font-mono text-retro-cyan">{formatByteSize(totalSize)}</span>
      </div>
    </div>
  );
}

/**
 * Multi-ROM Export View
 */
export function ExportMultiView() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const { getById, loading: libraryLoading } = useCharacterLibrary();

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
  const [arrangementOptions, setArrangementOptions] = useState<MultiArrangementOptions>(
    getDefaultArrangementOptions()
  );

  // Preview options
  const [previewOptions, setPreviewOptions] = useState<MultiPreviewOptions>(getDefaultPreviewOptions());

  // Filename
  const [filename, setFilename] = useState("");

  // Custom filler byte input
  const [customFillerByte, setCustomFillerByte] = useState("00");

  // Sensors for drag-and-drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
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
  const romBlocks = useMemo(
    () => calculateRomBlocks(roms, arrangementOptions),
    [roms, arrangementOptions]
  );

  // Calculate total size
  const totalSize = useMemo(
    () => calculateTotalSize(roms, arrangementOptions),
    [roms, arrangementOptions]
  );

  // Validate arrangement
  const validationError = useMemo(
    () => validateArrangementOptions(roms, arrangementOptions),
    [roms, arrangementOptions]
  );

  // ROM IDs for sortable context
  const romIds = useMemo(() => roms.map((r) => r.id), [roms]);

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

  const handleRemoveRom = useCallback((id: string) => {
    setRoms((prev) => {
      const filtered = prev.filter((r) => r.id !== id);
      // Re-assign colors to maintain order
      return filtered.map((r, index) => ({
        ...r,
        color: getRomColor(index),
      }));
    });
  }, []);

  const handleFlipSequence = useCallback(() => {
    setRoms((prev) => {
      const reversed = [...prev].reverse();
      // Re-assign colors to maintain order
      return reversed.map((r, index) => ({
        ...r,
        color: getRomColor(index),
      }));
    });
  }, []);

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

  const handleFillerByteChange = useCallback((fillerByte: number) => {
    setArrangementOptions((prev) => ({ ...prev, fillerByte }));
    setCustomFillerByte(fillerByte.toString(16).padStart(2, "0").toUpperCase());
  }, []);

  const handleCustomFillerByteChange = useCallback((value: string) => {
    setCustomFillerByte(value);
    const parsed = parseInt(value, 16);
    if (!isNaN(parsed) && parsed >= 0 && parsed <= 255) {
      setArrangementOptions((prev) => ({ ...prev, fillerByte: parsed }));
    }
  }, []);

  const handleAddressingDirectionChange = useCallback(
    (addressingDirection: "lsb" | "msb") => {
      setArrangementOptions((prev) => ({ ...prev, addressingDirection }));
    },
    []
  );

  const handleAddressFormatChange = useCallback(
    (addressFormat: MultiPreviewOptions["addressFormat"]) => {
      setPreviewOptions((prev) => ({ ...prev, addressFormat }));
    },
    []
  );

  const handleBlockClick = useCallback((romId: string | null) => {
    setHighlightedRomId((prev) => (prev === romId ? null : romId));
  }, []);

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
  const maxCharacterWidth = useMemo(
    () => Math.max(...roms.map((r) => r.config.width), 8),
    [roms]
  );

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
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-medium text-gray-300">ROM Sequence</h2>
                <button
                  onClick={handleFlipSequence}
                  disabled={roms.length < 2}
                  className="text-xs text-gray-400 hover:text-retro-cyan transition-colors disabled:opacity-50 disabled:hover:text-gray-400 flex items-center gap-1"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                  </svg>
                  Flip Sequence
                </button>
              </div>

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
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext items={romIds} strategy={verticalListSortingStrategy}>
                      <div className="space-y-2">
                        {roms.map((rom, index) => (
                          <SortableRomItem
                            key={rom.id}
                            rom={rom}
                            index={index}
                            onRemove={handleRemoveRom}
                          />
                        ))}
                      </div>
                    </SortableContext>

                    <DragOverlay>
                      {activeRom && <DragOverlayRomItem rom={activeRom} />}
                    </DragOverlay>
                  </DndContext>
                )}
              </div>
            </div>

            {/* Center: Options */}
            <div className="lg:col-span-1">
              <h2 className="text-sm font-medium text-gray-300 mb-4">Options</h2>
              <div className="card-retro p-4 space-y-6">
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

                {/* Arrangement options */}
                <div className="border-t border-retro-grid/30 pt-4">
                  <h3 className="text-xs font-medium text-gray-400 mb-3">Arrangement</h3>

                  {/* Fixed slot size toggle */}
                  <div className="space-y-3">
                    <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                      <ToggleSwitch
                        checked={arrangementOptions.useFixedSize}
                        onChange={handleUseFixedSizeChange}
                      />
                      Use fixed slot size
                    </label>

                    {/* Fixed slot size input */}
                    {arrangementOptions.useFixedSize && (
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Slot Size</label>
                        <SingleSelectDropdown
                          options={FIXED_SIZE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
                          value={arrangementOptions.fixedSlotSize}
                          onChange={handleFixedSlotSizeChange}
                          ariaLabel="Fixed slot size"
                        />
                        {validationError && (
                          <p className="text-xs text-red-400 mt-1">{validationError}</p>
                        )}
                      </div>
                    )}

                    {/* Filler byte selector */}
                    {arrangementOptions.useFixedSize && (
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Filler Byte</label>
                        <div className="flex gap-2">
                          <div className="flex-1">
                            <SingleSelectDropdown
                              options={[
                                ...FILLER_BYTE_PRESETS.map((p) => ({ value: p.value, label: p.label })),
                                { value: -1, label: "Custom..." },
                              ]}
                              value={
                                FILLER_BYTE_PRESETS.some((p) => p.value === arrangementOptions.fillerByte)
                                  ? arrangementOptions.fillerByte
                                  : -1
                              }
                              onChange={(v) => {
                                if (v !== -1) {
                                  handleFillerByteChange(v);
                                }
                              }}
                              ariaLabel="Filler byte"
                            />
                          </div>
                          {!FILLER_BYTE_PRESETS.some((p) => p.value === arrangementOptions.fillerByte) && (
                            <div className="w-20">
                              <div className="flex items-center">
                                <span className="text-xs text-gray-500 mr-1">$</span>
                                <input
                                  type="text"
                                  value={customFillerByte}
                                  onChange={(e) => handleCustomFillerByteChange(e.target.value.toUpperCase())}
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

                    {/* Addressing direction */}
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Addressing Direction</label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAddressingDirectionChange("lsb")}
                          className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                            arrangementOptions.addressingDirection === "lsb"
                              ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                              : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                          }`}
                        >
                          LSB (0→N)
                        </button>
                        <button
                          onClick={() => handleAddressingDirectionChange("msb")}
                          className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                            arrangementOptions.addressingDirection === "msb"
                              ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                              : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                          }`}
                        >
                          MSB (N→0)
                        </button>
                      </div>
                      <p className="text-[10px] text-gray-500 mt-1">
                        {arrangementOptions.addressingDirection === "lsb"
                          ? "ROM 1 at lowest address, ROM N at highest"
                          : "ROM 1 at highest address, ROM N at lowest"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Filename and export */}
                <div className="border-t border-retro-grid/30 pt-4">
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

                  <Button
                    onClick={handleExport}
                    variant="pink"
                    className="w-full mt-4"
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
                        Download Binary ({formatByteSize(totalSize)})
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* Right: Preview */}
            <div className="lg:col-span-1">
              <h2 className="text-sm font-medium text-gray-300 mb-4">Binary Layout</h2>
              <div className="card-retro p-4">
                <BinaryLayoutPreview
                  blocks={romBlocks}
                  totalSize={totalSize}
                  previewOptions={previewOptions}
                  onAddressFormatChange={handleAddressFormatChange}
                  highlightedRomId={highlightedRomId}
                  onBlockClick={handleBlockClick}
                />
              </div>
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
