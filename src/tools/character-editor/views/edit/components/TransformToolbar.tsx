/**
 * Transform Toolbar Component
 *
 * Vertical toolbar with character transformation tools.
 * Provides before/after preview in tooltips.
 * Actions grouped by category:
 * - Rotate: Left/right 90°
 * - Flip: Horizontal/vertical mirror
 * - Shift: Move pixels in any direction
 * - Fill operations: Clear, fill, invert, center
 * - Clipboard: Copy, paste, delete
 *
 * Uses ResponsiveToolbar internally for adaptive layout.
 *
 * @module tools/character-editor/views/edit/components/TransformToolbar
 */
"use client";

import { useCallback, useMemo, useState } from "react";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";
import { Character } from "@/tools/character-editor/lib/types";
import {
  rotateCharacter,
  shiftCharacter,
  flipHorizontal,
  flipVertical,
  invertCharacter,
  clearCharacter,
  fillCharacter,
  centerCharacter,
} from "@/tools/character-editor/lib/transforms";

// Icons from centralized library
import {
  RotateLeftIcon,
  RotateRightIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  ScaleIcon,
  CenterIcon,
} from "@/core/components/icons/TransformIcons";
import {
  AddIcon,
  DuplicateIcon,
  DeleteIcon,
  ClearIcon,
  FillIcon,
  InvertIcon,
} from "@/core/components/icons/ActionIcons";
import { ChevronUpIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "@/core/components/icons/NavigationIcons";
import { CopyFromSetIcon, ImportCharactersIcon } from "@/core/components/icons/FileIcons";

// Shared editor components
import { ToolbarButton } from "@/core/editor/components/ToolbarButton";
import { EDITOR_SHORTCUT_HINTS } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import { ToolbarSeparator } from "@/core/editor/components/ToolbarSeparator";

// Extracted components
import { TransformPreviewContent } from "./TransformPreview";

/** Type for toolbar section IDs */
type ToolbarSectionId = "shift" | "transform" | "modify" | "char";

/** Collapsible section for toolbar groups */
interface CollapsibleSectionProps {
  id: ToolbarSectionId;
  label: string;
  isExpanded: boolean;
  onToggle: (id: ToolbarSectionId) => void;
  children: React.ReactNode;
}

function CollapsibleSection({ id, label, isExpanded, onToggle, children }: CollapsibleSectionProps) {
  return (
    <div className="w-full">
      <button
        onClick={() => onToggle(id)}
        className="w-full flex items-center justify-between px-1 py-0.5 text-[10px] font-medium text-gray-400 hover:text-gray-300 transition-colors"
        aria-expanded={isExpanded}
        aria-controls={`toolbar-section-${id}`}
      >
        <span>{label}</span>
        <ChevronDownIcon className={`w-3 h-3 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
      </button>
      <div
        id={`toolbar-section-${id}`}
        // Closed, it is drawn at no height and its buttons were still in the tab order.
        inert={!isExpanded}
        className={`overflow-hidden transition-all duration-200 ease-in-out ${
          isExpanded ? "max-h-40 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="py-1">{children}</div>
      </div>
    </div>
  );
}

export interface TransformToolbarProps {
  /** Current character being edited (for preview) */
  character?: Character | null;
  /** Character dimensions (for clear/fill) */
  characterWidth?: number;
  /** Character dimensions (for clear/fill) */
  characterHeight?: number;
  /** Callback for shift operations */
  onShift: (direction: "up" | "down" | "left" | "right") => void;
  /** Callback for rotate operations */
  onRotate: (direction: "left" | "right") => void;
  /** Callback for flip horizontal */
  onFlipHorizontal: () => void;
  /** Callback for flip vertical */
  onFlipVertical: () => void;
  /** Callback for invert */
  onInvert: () => void;
  /** Callback for clear */
  onClear: () => void;
  /** Callback for fill */
  onFill: () => void;
  /** Callback for center content */
  onCenter: () => void;
  /** Callback for scale */
  onScale: () => void;
  /** Callback for delete */
  onDelete: () => void;
  /** Callback for copy from current set */
  onCopy: () => void;
  /** Callback for adding a new character */
  onAdd: () => void;
  /** Callback for duplicating selected characters */
  onDuplicate: () => void;
  /** Callback for importing characters */
  onImport: () => void;
  /** Whether toolbar is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Toolbar orientation */
  orientation?: "vertical" | "horizontal";
}

/**
 * Right-side toolbar for character transform operations
 * Features a cross layout for shift buttons and grouped transform operations
 */
export function TransformToolbar({
  character,
  characterWidth = 8,
  characterHeight = 8,
  onShift,
  onRotate,
  onFlipHorizontal,
  onFlipVertical,
  onInvert,
  onClear,
  onFill,
  onCenter,
  onScale,
  onDelete,
  onCopy,
  onAdd,
  onDuplicate,
  onImport,
  disabled = false,
  className = "",
  orientation = "vertical",
}: TransformToolbarProps) {
  const isSmallScreen = useIsSmallScreen();
  // Auto-switch to horizontal on mobile, or use explicit orientation prop
  const isHorizontal = orientation === "horizontal" || (orientation === "vertical" && isSmallScreen);
  // Track which sections are expanded: all four to begin with
  const [expandedSections, setExpandedSections] = useState<Set<ToolbarSectionId>>(
    new Set(["shift", "transform", "modify", "char"]),
  );

  const toggleSection = useCallback((id: ToolbarSectionId) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleShiftUp = useCallback(() => onShift("up"), [onShift]);
  const handleShiftDown = useCallback(() => onShift("down"), [onShift]);
  const handleShiftLeft = useCallback(() => onShift("left"), [onShift]);
  const handleShiftRight = useCallback(() => onShift("right"), [onShift]);
  const handleRotateLeft = useCallback(() => onRotate("left"), [onRotate]);
  const handleRotateRight = useCallback(() => onRotate("right"), [onRotate]);

  // Generate preview content for transform buttons
  const previews = useMemo(() => {
    if (!character) return null;

    const before = character.pixels;

    return {
      shiftUp: (
        <TransformPreviewContent
          before={before}
          after={shiftCharacter(character, "up").pixels}
          label="Shift Up"
          shortcut={EDITOR_SHORTCUT_HINTS.shiftUp}
        />
      ),
      shiftDown: (
        <TransformPreviewContent
          before={before}
          after={shiftCharacter(character, "down").pixels}
          label="Shift Down"
          shortcut={EDITOR_SHORTCUT_HINTS.shiftDown}
        />
      ),
      shiftLeft: (
        <TransformPreviewContent
          before={before}
          after={shiftCharacter(character, "left").pixels}
          label="Shift Left"
          shortcut={EDITOR_SHORTCUT_HINTS.shiftLeft}
        />
      ),
      shiftRight: (
        <TransformPreviewContent
          before={before}
          after={shiftCharacter(character, "right").pixels}
          label="Shift Right"
          shortcut={EDITOR_SHORTCUT_HINTS.shiftRight}
        />
      ),
      rotateLeft: (
        <TransformPreviewContent
          before={before}
          after={rotateCharacter(character, "left").pixels}
          label="Rotate Left"
          shortcut={EDITOR_SHORTCUT_HINTS.rotateLeft}
        />
      ),
      rotateRight: (
        <TransformPreviewContent
          before={before}
          after={rotateCharacter(character, "right").pixels}
          label="Rotate Right"
          shortcut={EDITOR_SHORTCUT_HINTS.rotateRight}
        />
      ),
      flipHorizontal: (
        <TransformPreviewContent
          before={before}
          after={flipHorizontal(character).pixels}
          label="Flip Horizontal"
          shortcut={EDITOR_SHORTCUT_HINTS.flipHorizontal}
        />
      ),
      flipVertical: (
        <TransformPreviewContent
          before={before}
          after={flipVertical(character).pixels}
          label="Flip Vertical"
          shortcut={EDITOR_SHORTCUT_HINTS.flipVertical}
        />
      ),
      invert: (
        <TransformPreviewContent
          before={before}
          after={invertCharacter(character).pixels}
          label="Invert Colors"
          shortcut={EDITOR_SHORTCUT_HINTS.invert}
        />
      ),
      center: (
        <TransformPreviewContent before={before} after={centerCharacter(character).pixels} label="Center Content" />
      ),
      clear: (
        <TransformPreviewContent
          before={before}
          after={clearCharacter(characterWidth, characterHeight).pixels}
          label="Clear"
        />
      ),
      fill: (
        <TransformPreviewContent
          before={before}
          after={fillCharacter(characterWidth, characterHeight).pixels}
          label="Fill"
        />
      ),
    };
  }, [character, characterWidth, characterHeight]);

  // Horizontal layout - Modify | Shift | Transform on top row, Character centered at bottom
  if (isHorizontal) {
    return (
      <div
        data-testid="transform-toolbar"
        className={`
          flex flex-col items-center gap-2 py-3 px-4 bg-retro-navy/50 border-b border-retro-grid/30
          ${className}
        `}
        role="toolbar"
        aria-label="Character transform tools"
      >
        {/* Top row: Modify | Shift | Transform */}
        <div className="flex items-start justify-center gap-6">
          {/* Left: Modify */}
          <div className="flex flex-col items-center gap-1">
            <div className="text-[10px] font-medium text-gray-400 mb-0.5">Modify</div>
            <div className="flex items-center gap-1">
              <ToolbarButton
                onClick={onInvert}
                disabled={disabled}
                tooltip="Invert Colors"
                shortcut={EDITOR_SHORTCUT_HINTS.invert}
                previewContent={previews?.invert}
              >
                <InvertIcon className="w-6 h-6" />
              </ToolbarButton>
            </div>
            <div className="flex items-center gap-1">
              <ToolbarButton onClick={onClear} disabled={disabled} tooltip="Clear" previewContent={previews?.clear}>
                <ClearIcon className="w-6 h-6" />
              </ToolbarButton>
              <ToolbarButton onClick={onFill} disabled={disabled} tooltip="Fill" previewContent={previews?.fill}>
                <FillIcon className="w-6 h-6" />
              </ToolbarButton>
            </div>
            <div className="flex items-center gap-1">
              <ToolbarButton onClick={onScale} disabled={disabled} tooltip="Scale Character">
                <ScaleIcon className="w-6 h-6" />
              </ToolbarButton>
              <ToolbarButton onClick={onCopy} disabled={disabled} tooltip="Copy from set" shortcut={EDITOR_SHORTCUT_HINTS.copyFromSet}>
                <CopyFromSetIcon className="w-6 h-6" />
              </ToolbarButton>
            </div>
          </div>

          {/* Center: Shift cross */}
          <div className="flex flex-col items-center gap-0.5">
            <div className="text-[10px] font-medium text-gray-400 mb-1">Shift</div>
            <ToolbarButton
              onClick={handleShiftUp}
              disabled={disabled}
              tooltip="Shift Up"
              shortcut={EDITOR_SHORTCUT_HINTS.shiftUp}
              previewContent={previews?.shiftUp}
            >
              <ChevronUpIcon className="w-6 h-6" />
            </ToolbarButton>
            <div className="flex items-center gap-0.5">
              <ToolbarButton
                onClick={handleShiftLeft}
                disabled={disabled}
                tooltip="Shift Left"
                shortcut={EDITOR_SHORTCUT_HINTS.shiftLeft}
                previewContent={previews?.shiftLeft}
              >
                <ChevronLeftIcon className="w-6 h-6" />
              </ToolbarButton>
              <ToolbarButton
                onClick={() => onCenter?.()}
                disabled={disabled || !onCenter}
                tooltip="Center Content"
                previewContent={previews?.center}
              >
                <CenterIcon className="w-6 h-6" />
              </ToolbarButton>
              <ToolbarButton
                onClick={handleShiftRight}
                disabled={disabled}
                tooltip="Shift Right"
                shortcut={EDITOR_SHORTCUT_HINTS.shiftRight}
                previewContent={previews?.shiftRight}
              >
                <ChevronRightIcon className="w-6 h-6" />
              </ToolbarButton>
            </div>
            <ToolbarButton
              onClick={handleShiftDown}
              disabled={disabled}
              tooltip="Shift Down"
              shortcut={EDITOR_SHORTCUT_HINTS.shiftDown}
              previewContent={previews?.shiftDown}
            >
              <ChevronDownIcon className="w-6 h-6" />
            </ToolbarButton>
          </div>

          {/* Right: Transform */}
          <div className="flex flex-col items-center gap-1">
            <div className="text-[10px] font-medium text-gray-400 mb-0.5">Transform</div>
            <div className="flex items-center gap-1">
              <ToolbarButton
                onClick={handleRotateLeft}
                disabled={disabled}
                tooltip="Rotate Left"
                shortcut={EDITOR_SHORTCUT_HINTS.rotateLeft}
                previewContent={previews?.rotateLeft}
              >
                <RotateLeftIcon className="w-6 h-6" />
              </ToolbarButton>
              <ToolbarButton
                onClick={handleRotateRight}
                disabled={disabled}
                tooltip="Rotate Right"
                shortcut={EDITOR_SHORTCUT_HINTS.rotateRight}
                previewContent={previews?.rotateRight}
              >
                <RotateRightIcon className="w-6 h-6" />
              </ToolbarButton>
            </div>
            <div className="flex items-center gap-1">
              <ToolbarButton
                onClick={onFlipHorizontal}
                disabled={disabled}
                tooltip="Flip Horizontal"
                shortcut={EDITOR_SHORTCUT_HINTS.flipHorizontal}
                previewContent={previews?.flipHorizontal}
              >
                <FlipHorizontalIcon className="w-6 h-6" />
              </ToolbarButton>
              <ToolbarButton
                onClick={onFlipVertical}
                disabled={disabled}
                tooltip="Flip Vertical"
                shortcut={EDITOR_SHORTCUT_HINTS.flipVertical}
                previewContent={previews?.flipVertical}
              >
                <FlipVerticalIcon className="w-6 h-6" />
              </ToolbarButton>
            </div>
          </div>
        </div>

        {/* Bottom row: Character group centered */}
        <div className="flex flex-col items-center gap-1">
          <div className="text-[10px] font-medium text-gray-400 mb-0.5">Character</div>
          <div className="flex items-center gap-1">
            <ToolbarButton onClick={onAdd} disabled={disabled} tooltip="Add new character" shortcut={EDITOR_SHORTCUT_HINTS.addCharacter}>
              <AddIcon />
            </ToolbarButton>
            <ToolbarButton onClick={onDuplicate} disabled={disabled} tooltip="Duplicate selected" shortcut={EDITOR_SHORTCUT_HINTS.duplicateSelected}>
              <DuplicateIcon />
            </ToolbarButton>
            <ToolbarButton onClick={onImport} disabled={disabled} tooltip="Import characters" shortcut={EDITOR_SHORTCUT_HINTS.importSet}>
              <ImportCharactersIcon className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={onDelete}
              disabled={disabled}
              tooltip="Delete character"
              shortcut={EDITOR_SHORTCUT_HINTS.deleteSelected}
              className="hover:text-red-400"
            >
              <DeleteIcon />
            </ToolbarButton>
          </div>
        </div>
      </div>
    );
  }

  // Vertical layout - original with collapsible sections
  return (
    <div
      data-testid="transform-toolbar"
      className={`
        flex flex-col items-center py-1 px-2 bg-retro-navy/50 border-l border-retro-grid/30 overflow-y-auto
        ${className}
      `}
      role="toolbar"
      aria-label="Character transform tools"
    >
      {/* Shift section with cross layout */}
      <CollapsibleSection id="shift" label="Shift" isExpanded={expandedSections.has("shift")} onToggle={toggleSection}>
        <div className="flex flex-col items-center gap-0.5">
          {/* Up button */}
          <ToolbarButton
            onClick={handleShiftUp}
            disabled={disabled}
            tooltip="Shift Up"
            shortcut={EDITOR_SHORTCUT_HINTS.shiftUp}
            previewContent={previews?.shiftUp}
          >
            <ChevronUpIcon />
          </ToolbarButton>

          {/* Left - Center - Right row */}
          <div className="flex items-center gap-0.5">
            <ToolbarButton
              onClick={handleShiftLeft}
              disabled={disabled}
              tooltip="Shift Left"
              shortcut={EDITOR_SHORTCUT_HINTS.shiftLeft}
              previewContent={previews?.shiftLeft}
            >
              <ChevronLeftIcon />
            </ToolbarButton>

            {/* Center button */}
            <ToolbarButton
              onClick={() => onCenter?.()}
              disabled={disabled || !onCenter}
              tooltip="Center Content"
              previewContent={previews?.center}
            >
              <CenterIcon />
            </ToolbarButton>

            <ToolbarButton
              onClick={handleShiftRight}
              disabled={disabled}
              tooltip="Shift Right"
              shortcut={EDITOR_SHORTCUT_HINTS.shiftRight}
              previewContent={previews?.shiftRight}
            >
              <ChevronRightIcon />
            </ToolbarButton>
          </div>

          {/* Down button */}
          <ToolbarButton
            onClick={handleShiftDown}
            disabled={disabled}
            tooltip="Shift Down"
            shortcut={EDITOR_SHORTCUT_HINTS.shiftDown}
            previewContent={previews?.shiftDown}
          >
            <ChevronDownIcon />
          </ToolbarButton>
        </div>
      </CollapsibleSection>

      <ToolbarSeparator />

      {/* Transform section */}
      <CollapsibleSection
        id="transform"
        label="Transform"
        isExpanded={expandedSections.has("transform")}
        onToggle={toggleSection}
      >
        <div className="flex items-center justify-center gap-1">
          <ToolbarButton
            onClick={handleRotateLeft}
            disabled={disabled}
            tooltip="Rotate Left"
            shortcut={EDITOR_SHORTCUT_HINTS.rotateLeft}
            previewContent={previews?.rotateLeft}
          >
            <RotateLeftIcon />
          </ToolbarButton>
          <ToolbarButton
            onClick={handleRotateRight}
            disabled={disabled}
            tooltip="Rotate Right"
            shortcut={EDITOR_SHORTCUT_HINTS.rotateRight}
            previewContent={previews?.rotateRight}
          >
            <RotateRightIcon />
          </ToolbarButton>
        </div>
        <div className="flex items-center justify-center gap-1">
          <ToolbarButton
            onClick={onFlipHorizontal}
            disabled={disabled}
            tooltip="Flip Horizontal"
            shortcut={EDITOR_SHORTCUT_HINTS.flipHorizontal}
            previewContent={previews?.flipHorizontal}
          >
            <FlipHorizontalIcon />
          </ToolbarButton>
          <ToolbarButton
            onClick={onFlipVertical}
            disabled={disabled}
            tooltip="Flip Vertical"
            shortcut={EDITOR_SHORTCUT_HINTS.flipVertical}
            previewContent={previews?.flipVertical}
          >
            <FlipVerticalIcon />
          </ToolbarButton>
        </div>
      </CollapsibleSection>

      <ToolbarSeparator />

      {/* Modify section */}
      <CollapsibleSection
        id="modify"
        label="Modify"
        isExpanded={expandedSections.has("modify")}
        onToggle={toggleSection}
      >
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1">
            <ToolbarButton
              onClick={onInvert}
              disabled={disabled}
              tooltip="Invert Colors"
              shortcut={EDITOR_SHORTCUT_HINTS.invert}
              previewContent={previews?.invert}
            >
              <InvertIcon />
            </ToolbarButton>
          </div>
          <div className="flex items-center gap-1">
            <ToolbarButton onClick={onClear} disabled={disabled} tooltip="Clear" previewContent={previews?.clear}>
              <ClearIcon />
            </ToolbarButton>
            <ToolbarButton onClick={onFill} disabled={disabled} tooltip="Fill" previewContent={previews?.fill}>
              <FillIcon />
            </ToolbarButton>
          </div>
          <div className="flex items-center gap-1">
            <ToolbarButton onClick={onScale} disabled={disabled} tooltip="Scale Character">
              <ScaleIcon />
            </ToolbarButton>
            <ToolbarButton onClick={onCopy} disabled={disabled} tooltip="Copy from character set" shortcut={EDITOR_SHORTCUT_HINTS.copyFromSet}>
              <CopyFromSetIcon className="w-4 h-4" />
            </ToolbarButton>
          </div>
        </div>
      </CollapsibleSection>

      <ToolbarSeparator />

      {/* Character section */}
      <CollapsibleSection id="char" label="Char" isExpanded={expandedSections.has("char")} onToggle={toggleSection}>
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1">
            <ToolbarButton onClick={onAdd} disabled={disabled} tooltip="Add new character" shortcut={EDITOR_SHORTCUT_HINTS.addCharacter}>
              <AddIcon />
            </ToolbarButton>
            <ToolbarButton
              onClick={onDuplicate}
              disabled={disabled}
              tooltip="Duplicate selected characters"
              shortcut={EDITOR_SHORTCUT_HINTS.duplicateSelected}
            >
              <DuplicateIcon />
            </ToolbarButton>
          </div>
          <div className="flex items-center gap-1">
            <ToolbarButton
              onClick={onImport}
              disabled={disabled}
              tooltip="Import characters from another set"
              shortcut={EDITOR_SHORTCUT_HINTS.importSet}
            >
              <ImportCharactersIcon className="w-4 h-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={onDelete}
              disabled={disabled}
              tooltip="Delete character"
              shortcut={EDITOR_SHORTCUT_HINTS.deleteSelected}
              className="hover:text-red-400"
            >
              <DeleteIcon />
            </ToolbarButton>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
}
