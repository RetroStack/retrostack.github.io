"use client";

import { useState, useCallback, useMemo } from "react";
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
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CharacterDisplay } from "@/tools/character-editor/components/character/CharacterDisplay";
import { Character } from "@/tools/character-editor/lib/types";
import { Modal, ModalHeader, ModalContent, ModalActions } from "@/core/components/Modal";

export interface ReorderModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Array of characters to reorder */
  characters: Character[];
  /** Callback when reorder is applied */
  onReorder: (newCharacters: Character[]) => void;
}

interface SortableCharacterProps {
  id: string;
  character: Character;
  index: number;
}

function SortableCharacter({ id, character, index }: SortableCharacterProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`
        p-1.5 rounded border-2 transition-all cursor-grab active:cursor-grabbing
        ${
          isDragging
            ? "border-retro-cyan bg-retro-cyan/20 opacity-50"
            : "border-retro-grid/30 hover:border-retro-grid/50"
        }
      `}
      title={`Character ${index}`}
    >
      <CharacterDisplay character={character} mode="small" smallScale={3} />
      <div className="text-[8px] text-gray-400 text-center mt-0.5">{index}</div>
    </div>
  );
}

function DragOverlayCharacter({ character }: { character: Character }) {
  return (
    <div className="p-1.5 rounded border-2 border-retro-cyan bg-retro-navy shadow-lg">
      <CharacterDisplay character={character} mode="small" smallScale={3} />
    </div>
  );
}

/**
 * Modal for reordering characters using drag-and-drop
 */
export function ReorderModal({ isOpen, onClose, characters, onReorder }: ReorderModalProps) {
  // Local copy of characters for reordering. The modal is mounted only while
  // open, so the initial copy is taken once from the characters it opens with.
  const [localCharacters, setLocalCharacters] = useState<Character[]>(() => [...characters]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Generate stable IDs for each character
  const characterIds = useMemo(() => localCharacters.map((_, index) => `char-${index}`), [localCharacters]);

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

  // Get the active character for the drag overlay
  const activeCharacter = useMemo(() => {
    if (!activeId) return null;
    const index = parseInt(activeId.replace("char-", ""), 10);
    return localCharacters[index] || null;
  }, [activeId, localCharacters]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    setActiveId(null);

    if (over && active.id !== over.id) {
      const oldIndex = parseInt((active.id as string).replace("char-", ""), 10);
      const newIndex = parseInt((over.id as string).replace("char-", ""), 10);

      setLocalCharacters((chars) => arrayMove(chars, oldIndex, newIndex));
    }
  }, []);

  const handleDragCancel = useCallback(() => setActiveId(null), []);

  // Escape while a character is in hand belongs to the drag, which puts the
  // character back. The dialog took the same key for itself and closed, and
  // every move made since it opened went with it.
  const closeUnlessDragging = useCallback(() => {
    if (activeId === null) onClose();
  }, [activeId, onClose]);

  const handleApply = useCallback(() => {
    onReorder(localCharacters);
    onClose();
  }, [localCharacters, onReorder, onClose]);

  // Check if order has changed
  const hasChanges = useMemo(() => {
    if (localCharacters.length !== characters.length) return true;
    return localCharacters.some((char, index) => char !== characters[index]);
  }, [localCharacters, characters]);

  return (
    <Modal ariaLabel="Reorder Characters" isOpen={isOpen} onClose={closeUnlessDragging} onConfirm={handleApply} confirmOnEnter confirmDisabled={!hasChanges} size="3xl" maxHeight="80vh">
      <ModalHeader>
        <h2 className="text-lg font-medium text-white">Reorder Characters</h2>
        <p className="text-xs text-gray-400 mt-1">Drag and drop characters to reorder them</p>
      </ModalHeader>

      <ModalContent scrollable className="p-4">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <SortableContext items={characterIds} strategy={rectSortingStrategy}>
            <div
              className="grid gap-2 bg-black/30 rounded-lg p-3"
              style={{ gridTemplateColumns: "repeat(auto-fill, minmax(50px, 1fr))" }}
            >
              {localCharacters.map((char, index) => (
                <SortableCharacter key={characterIds[index]} id={characterIds[index]} character={char} index={index} />
              ))}
            </div>
          </SortableContext>

          <DragOverlay>{activeCharacter && <DragOverlayCharacter character={activeCharacter} />}</DragOverlay>
        </DndContext>
      </ModalContent>

      <ModalActions onCancel={onClose} onConfirm={handleApply} confirmDisabled={!hasChanges} />
    </Modal>
  );
}
