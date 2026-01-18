"use client";

import { useState, useCallback, useMemo } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/core/components/Button";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/core/components/Modal";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { getRomColor, WizardRomEntry } from "@/tools/character-editor/lib/exports/wizardTypes";
import {
  bytesPerCharacter,
  SerializedCharacterSet,
  Character,
  CharacterSetConfig,
} from "@/tools/character-editor/lib/types";
import { deserializeCharacterSet } from "@/tools/character-editor/lib/import/binary";

interface RomSelectionStepProps {
  wizard: UseExportWizardReturn;
}

/**
 * Format byte size for display
 */
function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Sortable ROM list item
 */
interface SortableRomItemProps {
  rom: WizardRomEntry;
  onRemove: (id: string) => void;
}

function SortableRomItem({ rom, onRemove }: SortableRomItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: rom.id });
  const color = getRomColor(rom.colorIndex);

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
      {/* Drag handle - large touch target */}
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-gray-500 hover:text-gray-300 p-2 -m-2 touch-none"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </div>

      {/* Color indicator */}
      <div
        className="w-3 h-8 rounded-sm shrink-0"
        style={{ backgroundColor: color.value }}
        title={`ROM ${rom.colorIndex + 1}`}
      />

      {/* Type indicator */}
      <div
        className="w-5 h-5 rounded flex items-center justify-center shrink-0"
        title={rom.type === "character-set" ? "Character Set" : "Raw Binary"}
      >
        {rom.type === "character-set" ? (
          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
        ) : (
          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"
            />
          </svg>
        )}
      </div>

      {/* ROM info */}
      <div className="flex-1 min-w-0">
        <div className="text-sm text-gray-200 truncate">{rom.name}</div>
        <div className="text-xs text-gray-500">
          {rom.characterCount} chars &middot; {formatByteSize(rom.size)}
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
 * Drag overlay for the dragged ROM item
 */
function DragOverlayRomItem({ rom }: { rom: WizardRomEntry }) {
  const color = getRomColor(rom.colorIndex);

  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-retro-cyan bg-retro-navy shadow-lg">
      <div className="text-gray-500">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </div>
      <div className="w-3 h-8 rounded-sm shrink-0" style={{ backgroundColor: color.value }} />
      <div className="flex-1 min-w-0">
        <div className="text-sm text-gray-200 truncate">{rom.name}</div>
        <div className="text-xs text-gray-500">
          {rom.characterCount} chars &middot; {formatByteSize(rom.size)}
        </div>
      </div>
    </div>
  );
}

/**
 * Modal for adding ROMs from the library
 */
interface AddRomsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddRoms: (ids: string[]) => void;
  excludeIds: string[];
}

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

function AddRomsListItem({
  characterSet,
  isSelected,
  onToggle,
}: {
  characterSet: SerializedCharacterSet;
  isSelected: boolean;
  onToggle: () => void;
}) {
  const { characters, config } = useCharacterPreviewData(characterSet);
  const size = characters.length * bytesPerCharacter(config);

  return (
    <button
      onClick={onToggle}
      className={`
        w-full flex items-center gap-2 lg:gap-3 p-2 lg:p-3 rounded-lg border text-left transition-colors overflow-hidden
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

      {/* Mini preview - smaller on mobile, larger on desktop (lg: >= 1024px) */}
      <div className="w-20 h-8 lg:w-36 lg:h-14 bg-black/50 rounded flex-shrink-0 p-0.5 lg:p-1 flex items-center justify-center">
        {/* Mobile preview (hidden on lg+) */}
        <div className="lg:hidden w-full h-full flex items-center justify-center">
          <CharacterPreview
            characters={characters}
            config={config}
            maxCharacters={32}
            maxWidth={72}
            maxHeight={28}
            forceColumns={8}
          />
        </div>
        {/* Desktop preview (hidden below lg) */}
        <div className="hidden lg:flex w-full h-full items-center justify-center">
          <CharacterPreview
            characters={characters}
            config={config}
            maxCharacters={96}
            maxWidth={128}
            maxHeight={48}
            forceColumns={16}
          />
        </div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 overflow-hidden">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="text-sm text-white truncate">{characterSet.metadata.name}</span>
          {characterSet.metadata.isBuiltIn && (
            <span className="px-1.5 py-0.5 text-[10px] bg-retro-purple/30 text-retro-pink rounded flex-shrink-0">
              Built-in
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500 overflow-hidden">
          <span className="flex-shrink-0">{characters.length} chars</span>
          <span className="flex-shrink-0">·</span>
          <span className="flex-shrink-0">{formatByteSize(size)}</span>
          {characterSet.metadata.manufacturer && (
            <>
              <span className="flex-shrink-0 hidden sm:inline">·</span>
              <span className="truncate hidden sm:inline">{characterSet.metadata.manufacturer}</span>
            </>
          )}
        </div>
      </div>
    </button>
  );
}

function AddRomsModal({ isOpen, onClose, onAddRoms, excludeIds }: AddRomsModalProps) {
  const { characterSets, loading } = useCharacterLibrary();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");

  const availableSets = useMemo(() => {
    return characterSets.filter((set) => {
      if (excludeIds.includes(set.metadata.id)) return false;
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
        <h2 className="text-lg font-medium text-white">Add ROMs</h2>
      </ModalHeader>

      <div className="px-4 py-3 border-b border-retro-grid/30">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ROMs..."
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
        {selectedIds.size > 0 && <p className="text-xs text-retro-cyan mt-2">{selectedIds.size} selected</p>}
      </div>

      <ModalContent scrollable className="!p-0">
        <div className="p-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-8 h-8 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
            </div>
          ) : availableSets.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchQuery
                ? "No ROMs match your search"
                : excludeIds.length > 0
                  ? "All ROMs have been added"
                  : "No ROMs available"}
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
        </div>
      </ModalContent>

      <ModalActions
        onCancel={handleClose}
        onConfirm={handleConfirm}
        cancelLabel="Cancel"
        confirmLabel={`Add ${selectedIds.size || ""} Selected`.trim()}
        confirmDisabled={selectedIds.size === 0}
        confirmVariant="cyan"
      />
    </Modal>
  );
}

/**
 * Step 1: ROM Selection
 */
export function RomSelectionStep({ wizard }: RomSelectionStepProps) {
  const { roms, selectedRomIds, removeRom, reorderRoms, addRoms } = wizard;
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 150,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const activeRom = useMemo(() => {
    if (!activeId) return null;
    return roms.find((r) => r.id === activeId) ?? null;
  }, [activeId, roms]);

  const romIds = useMemo(() => roms.map((r) => r.id), [roms]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveId(null);

      if (over && active.id !== over.id) {
        const oldIndex = roms.findIndex((r) => r.id === active.id);
        const newIndex = roms.findIndex((r) => r.id === over.id);
        reorderRoms(oldIndex, newIndex);
      }
    },
    [roms, reorderRoms],
  );

  const handleAddRoms = useCallback(
    (ids: string[]) => {
      addRoms(ids);
      setShowAddModal(false);
    },
    [addRoms],
  );

  const totalSize = useMemo(() => roms.reduce((sum, rom) => sum + rom.size, 0), [roms]);

  return (
    <div className="space-y-6">
      {/* ROM list */}
      <div className="card-retro p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-gray-300">Selected ROMs</h3>
          {roms.length > 0 && (
            <span className="text-xs text-gray-500">
              {roms.length} ROM{roms.length !== 1 ? "s" : ""} · {formatByteSize(totalSize)}
            </span>
          )}
        </div>

        {roms.length === 0 ? (
          <div className="text-center py-8">
            <svg className="w-12 h-12 mx-auto mb-3 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
            <p className="text-sm text-gray-500 mb-4">No ROMs selected</p>
            <Button variant="amber" onClick={() => setShowAddModal(true)}>
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add ROMs
            </Button>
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
                  {roms.map((rom) => (
                    <SortableRomItem key={rom.id} rom={rom} onRemove={removeRom} />
                  ))}
                </div>
              </SortableContext>

              <DragOverlay>{activeRom && <DragOverlayRomItem rom={activeRom} />}</DragOverlay>
            </DndContext>

            <button
              onClick={() => setShowAddModal(true)}
              className="w-full mt-4 py-2 border border-dashed border-retro-grid/50 rounded text-sm text-gray-400 hover:text-retro-amber hover:border-retro-amber transition-colors flex items-center justify-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add More
            </button>
          </>
        )}
      </div>

      {/* Tips */}
      <div className="bg-retro-navy/30 rounded-lg p-4 border border-retro-grid/20">
        <h4 className="text-xs font-medium text-gray-400 mb-2">Tips</h4>
        <ul className="text-xs text-gray-500 space-y-1">
          <li>• Drag and drop to reorder ROMs</li>
          <li>• Different export formats support different features</li>
        </ul>
      </div>

      {/* Add ROMs Modal */}
      <AddRomsModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAddRoms={handleAddRoms}
        excludeIds={selectedRomIds}
      />
    </div>
  );
}
