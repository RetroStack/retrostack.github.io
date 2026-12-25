/**
 * Character ROM Editor - the edit view's dialogs
 *
 * Every dialog, modal and menu the edit page opens, in the order the page
 * rendered them. The page owns all of the state; this only draws it, so that
 * a change to a dialog is not a change to a 1,900-line page.
 *
 * @module tools/character-editor/views/edit/EditModals
 */
"use client";

import { plainQuote } from "@/core/agent/lib/confirmText";
import { deleteItemsQuestion } from "@/core/library/lib/messages";
import { CLEAR_HISTORY_QUESTION, RESET_QUESTION } from "@/tools/character-editor/lib/messages";
import type { ComponentProps } from "react";
import { CharacterContextMenu, type useContextMenu } from "@/tools/character-editor/components/character/CharacterContextMenu";
import { KeyboardShortcutsHelp } from "@/tools/character-editor/components/help/KeyboardShortcutsHelp";
import { TipsOverlay } from "@/tools/character-editor/components/help/TipsOverlay";
import { MetadataEditModal } from "@/tools/character-editor/components/modals/MetadataEditModal";
import { Modal } from "@/core/components/Modal";
import type { leaveQuestion } from "@/tools/character-editor/lib/leaveQuestion";
import { ResizeModal } from "@/tools/character-editor/views/edit/modals/ResizeModal";
import { ImportCharactersModal } from "@/tools/character-editor/views/edit/modals/ImportCharactersModal";
import { CopyCharacterModal } from "@/tools/character-editor/views/edit/modals/CopyCharacterModal";
import { ReorderModal } from "@/tools/character-editor/views/edit/modals/ReorderModal";
import { ScaleModal } from "@/tools/character-editor/views/edit/modals/ScaleModal";
import { GoToCharacterModal } from "@/tools/character-editor/views/edit/modals/GoToCharacterModal";
import { AsciiMapModal } from "@/tools/character-editor/views/edit/modals/AsciiMapModal";
import { TextPreviewModal } from "@/tools/character-editor/views/edit/modals/TextPreviewModal";
import { SnapshotsModal } from "@/tools/character-editor/views/edit/modals/SnapshotsModal";
import { ShareModal } from "@/tools/character-editor/views/edit/modals/ShareModal";
import { OverlaySearchModal } from "@/tools/character-editor/views/edit/modals/OverlaySearchModal";
import { SimilarCharactersModal } from "@/tools/character-editor/views/edit/modals/SimilarCharactersModal";
import { NotesModal } from "@/tools/character-editor/views/edit/modals/NotesModal";
import { HexPasteModal } from "@/tools/character-editor/views/edit/modals/HexPasteModal";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { RecoverChangesDialog } from "@/core/components/dialogs/RecoverChangesDialog";
import type { useAutoSave } from "@/tools/character-editor/hooks/useAutoSave";
import type { useSnapshots } from "@/tools/character-editor/hooks/useSnapshots";
import type { useNotes } from "@/tools/character-editor/hooks/useNotes";
import type { useToolTipsOverlay } from "@/core/hooks/useToolContext";
import type { useCharacterEditor } from "@/tools/character-editor/hooks/useCharacterEditor";
import type { UseModalManagerResult } from "@/core/hooks/useModalManager";
import type { CharacterEditorModal } from "@/tools/character-editor/lib/modals";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import type { CustomColors } from "@/tools/character-editor/lib/data/colorPresets";
import { isImeComposing } from "@/core/lib/utils/composition";
import { TextInput } from "@/core/components/TextInput";

/** What the edit page holds that its dialogs show and call. */
export interface EditModalsProps {
  autoSave: ReturnType<typeof useAutoSave>;
  modals: UseModalManagerResult<CharacterEditorModal>;
  shortcuts: ComponentProps<typeof KeyboardShortcutsHelp>["shortcuts"];
  tipsOverlay: ReturnType<typeof useToolTipsOverlay>;
  characterSet: CharacterSet | null;
  editor: ReturnType<typeof useCharacterEditor>;
  colors: CustomColors;
  snapshots: ReturnType<typeof useSnapshots>;
  notes: ReturnType<typeof useNotes>;
  id: string | null;
  totalCharacters: number;
  contextMenu: ReturnType<typeof useContextMenu>["contextMenu"];
  contextMenuItems: ComponentProps<typeof CharacterContextMenu>["items"];
  hideContextMenu: () => void;
  leaveAsk: ReturnType<typeof leaveQuestion> | null;
  saveAsName: string;
  setSaveAsName: (name: string) => void;
  saveAsError: string | null;
  setSaveAsError: (error: string | null) => void;
  savingAs: boolean;
  duplicateName: string;
  setDuplicateName: (name: string) => void;
  duplicateError: string | null;
  setDuplicateError: (error: string | null) => void;
  duplicating: boolean;
  deleting: boolean;
  handleRecover: ComponentProps<typeof RecoverChangesDialog>["onRecover"];
  handleMetadataUpdate: ComponentProps<typeof MetadataEditModal>["onSave"];
  handleResize: ComponentProps<typeof ResizeModal>["onResize"];
  copyIntoSelection: ComponentProps<typeof CopyCharacterModal>["onCopy"];
  handleSnapshotSave: ComponentProps<typeof SnapshotsModal>["onSave"];
  handleSnapshotDelete: ComponentProps<typeof SnapshotsModal>["onDelete"];
  handleSnapshotRename: ComponentProps<typeof SnapshotsModal>["onRename"];
  handleSnapshotRestore: ComponentProps<typeof SnapshotsModal>["onRestoreApply"];
  setOverlayCharacterSet: (set: CharacterSet | null) => void;
  addPastedCharacters: ComponentProps<typeof HexPasteModal>["onImport"];
  addImportedCharacters: ComponentProps<typeof ImportCharactersModal>["onImport"];
  reorderCharacters: ComponentProps<typeof ReorderModal>["onReorder"];
  handleSaveAs: () => void | Promise<void>;
  handleDuplicate: () => void | Promise<void>;
  handleDelete: ComponentProps<typeof ConfirmDialog>["onConfirm"];
  saveAndLeave: ComponentProps<typeof ConfirmDialog>["onConfirm"];
  leaveWithoutSaving: () => void;
  closeLeaveQuestion: () => void;
  confirmReset: () => void;
  confirmClearHistory: () => void;
  confirmDeleteCharacters: () => void;
}

export function EditModals({
  autoSave,
  modals,
  shortcuts,
  tipsOverlay,
  characterSet,
  editor,
  colors,
  snapshots,
  notes,
  id,
  totalCharacters,
  contextMenu,
  contextMenuItems,
  hideContextMenu,
  leaveAsk,
  saveAsName,
  setSaveAsName,
  saveAsError,
  setSaveAsError,
  savingAs,
  duplicateName,
  setDuplicateName,
  duplicateError,
  setDuplicateError,
  duplicating,
  deleting,
  handleRecover,
  handleMetadataUpdate,
  handleResize,
  copyIntoSelection,
  handleSnapshotSave,
  handleSnapshotDelete,
  handleSnapshotRename,
  handleSnapshotRestore,
  setOverlayCharacterSet,
  addPastedCharacters,
  addImportedCharacters,
  reorderCharacters,
  handleSaveAs,
  handleDuplicate,
  handleDelete,
  saveAndLeave,
  leaveWithoutSaving,
  closeLeaveQuestion,
  confirmReset,
  confirmClearHistory,
  confirmDeleteCharacters,
}: EditModalsProps) {
  return (
    <>
      {/* Recovery dialog */}
      <RecoverChangesDialog
        isOpen={autoSave.hasRecoveryData}
        message="We found unsaved changes from a previous session. Would you like to recover them?"
        lastEdited={autoSave.recoveryData?.timestamp}
        onRecover={handleRecover}
        onDiscard={autoSave.discard}
      />

      {/* Keyboard shortcuts help */}
      <KeyboardShortcutsHelp
        isOpen={modals.isOpen("shortcuts-help")}
        onClose={() => modals.close("shortcuts-help")}
        shortcuts={shortcuts}
      />

      {/* Tips overlay */}
      <TipsOverlay
        isOpen={tipsOverlay.isOpen}
        onClose={tipsOverlay.close}
        autoShowEnabled={tipsOverlay.autoShowEnabled}
        onAutoShowChange={tipsOverlay.setAutoShowEnabled}
        expandedCategories={tipsOverlay.expandedCategories}
        onToggleCategory={tipsOverlay.toggleCategory}
        onFirstClose={tipsOverlay.markAsSeen}
      />

      {/* Metadata edit modal */}
      {characterSet && modals.isOpen("metadata") && (
        <MetadataEditModal
          isOpen
          onClose={() => modals.close("metadata")}
          metadata={characterSet.metadata}
          onSave={handleMetadataUpdate}
          pinOnly={characterSet.metadata.isBuiltIn}
        />
      )}

      {/* Resize modal */}
      {modals.isOpen("resize") && (
        <ResizeModal
          isOpen
          onClose={() => modals.close("resize")}
          currentWidth={editor.config.width}
          currentHeight={editor.config.height}
          onResize={handleResize}
        />
      )}

      {/* Import characters modal */}
      {modals.isOpen("import") && (
        <ImportCharactersModal
          isOpen
          onClose={() => modals.close("import")}
          currentConfig={editor.config}
          onImport={addImportedCharacters}
        />
      )}

      {/* Copy character modal */}
      {modals.isOpen("copy") && (
        <CopyCharacterModal
          isOpen
          onClose={() => modals.close("copy")}
          characters={editor.characters}
          currentIndex={editor.selectedIndex}
          onCopy={copyIntoSelection}
        />
      )}

      {/* Reorder characters modal */}
      {modals.isOpen("reorder") && (
        <ReorderModal
          isOpen
          onClose={() => modals.close("reorder")}
          characters={editor.characters}
          onReorder={reorderCharacters}
        />
      )}

      {/* Scale modal */}
      {modals.isOpen("scale") && (
        <ScaleModal
          isOpen
          onClose={() => modals.close("scale")}
          onScale={(scale, anchor, algorithm) => {
            editor.scaleSelected(scale, anchor, algorithm);
            modals.close("scale");
          }}
          characters={editor.characters}
          selectedIndices={editor.selectedIndices}
          config={editor.config}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
        />
      )}

      {/* Go to character modal */}
      {modals.isOpen("goto") && (
        <GoToCharacterModal
          isOpen
          onClose={() => modals.close("goto")}
          totalCharacters={totalCharacters}
          currentIndex={editor.selectedIndex}
          onGoTo={(index) => editor.setSelectedIndex(index)}
        />
      )}

      {/* ASCII map modal */}
      {modals.isOpen("ascii-map") && (
        <AsciiMapModal
          isOpen
          onClose={() => modals.close("ascii-map")}
          characters={editor.characters}
          selectedIndex={editor.selectedIndex}
          onSelect={(index) => editor.setSelectedIndex(index)}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
        />
      )}

      {/* Text preview modal */}
      {modals.isOpen("text-preview") && (
        <TextPreviewModal
          isOpen
          onClose={() => modals.close("text-preview")}
          characters={editor.characters}
          config={editor.config}
          colors={colors}
        />
      )}

      {/* Snapshots modal */}
      {modals.isOpen("snapshots") && (
        <SnapshotsModal
          isOpen
          onClose={() => modals.close("snapshots")}
          snapshots={snapshots.snapshots}
          loading={snapshots.loading}
          loadError={snapshots.loadError}
          actionError={snapshots.actionError}
          onRetry={snapshots.refresh}
          isAtCapacity={snapshots.isAtCapacity}
          maxSnapshots={snapshots.maxSnapshots}
          currentCharacters={editor.characters}
          currentConfig={editor.config}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
          onSave={handleSnapshotSave}
          onRestore={snapshots.restore}
          onDelete={handleSnapshotDelete}
          onRename={handleSnapshotRename}
          onRestoreApply={handleSnapshotRestore}
        />
      )}

      {/* Notes modal */}
      {modals.isOpen("notes") && (
        <NotesModal
          isOpen
          onClose={() => modals.close("notes")}
          notes={notes.notes}
          loading={notes.loading}
          loadError={notes.loadError}
          actionError={notes.actionError}
          onRetry={notes.refresh}
          characterSetName={characterSet?.metadata.name ?? ""}
          onAdd={notes.addNote}
          onUpdate={notes.updateNote}
          onDelete={notes.deleteNote}
        />
      )}

      {/* Share modal */}
      {characterSet && modals.isOpen("share") && (
        <ShareModal
          isOpen
          onClose={() => modals.close("share")}
          name={characterSet.metadata.name}
          description={characterSet.metadata.description}
          characters={editor.characters}
          config={editor.config}
        />
      )}

      {/* Overlay search modal */}
      {modals.isOpen("overlay-search") && (
        <OverlaySearchModal
          isOpen
          onClose={() => modals.close("overlay-search")}
          excludeId={id || undefined}
          onSelectSet={setOverlayCharacterSet}
        />
      )}

      {/* Similar characters modal */}
      {characterSet && modals.isOpen("similar-characters") && (
        <SimilarCharactersModal
          isOpen
          onClose={() => modals.close("similar-characters")}
          currentCharacters={editor.characters}
          currentConfig={editor.config}
          excludeId={id || undefined}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
          onSelectForOverlay={setOverlayCharacterSet}
        />
      )}

      {/* Hex paste modal */}
      {modals.isOpen("hex-paste") && (
        <HexPasteModal
          isOpen
          onClose={() => modals.close("hex-paste")}
          currentConfig={editor.config}
          onImport={addPastedCharacters}
        />
      )}

      {/* Character context menu */}
      {contextMenu && (
        <CharacterContextMenu x={contextMenu.x} y={contextMenu.y} items={contextMenuItems} onClose={hideContextMenu} />
      )}

      {/* Save As dialog */}
      <Modal isOpen={modals.isOpen("save-as")} onClose={() => modals.close("save-as")} size="md" className="p-6" ariaLabel="Save As">
        <h2 className="text-lg font-medium text-white mb-4">Save As</h2>
        <div className="mb-4">
          <label className="block text-sm text-gray-300 mb-1">New name</label>
          <TextInput
            type="text"
            aria-label="New name"
            value={saveAsName}
            onChange={(e) => {
              setSaveAsName(e.target.value);
              setSaveAsError(null);
            }}
            placeholder="Character set name"
            autoFocus
            onKeyDown={(e) => {
              if (isImeComposing(e)) return;
              if (e.key === "Enter" && saveAsName.trim()) {
                handleSaveAs();
              }
            }}
          />
          {saveAsError && (
            <p role="alert" className="mt-2 text-sm text-red-400">
              {saveAsError}
            </p>
          )}
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => modals.close("save-as")}
            className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveAs}
            disabled={!saveAsName.trim() || savingAs}
            className="flex-1 px-4 py-2 text-sm bg-retro-cyan/20 border border-retro-cyan rounded text-retro-cyan hover:bg-retro-cyan/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {savingAs ? "Saving..." : "Save"}
          </button>
        </div>
      </Modal>

      {/* Duplicate dialog */}
      <Modal isOpen={modals.isOpen("duplicate")} onClose={() => modals.close("duplicate")} size="md" className="p-6" ariaLabel="Duplicate Character Set">
        <h2 className="text-lg font-medium text-white mb-4">Duplicate Character Set</h2>
        <div className="mb-4">
          <label className="block text-sm text-gray-300 mb-1">Name for duplicate</label>
          <TextInput
            type="text"
            aria-label="Name for duplicate"
            value={duplicateName}
            onChange={(e) => {
              setDuplicateName(e.target.value);
              setDuplicateError(null);
            }}
            placeholder="Character set name"
            autoFocus
            onKeyDown={(e) => {
              if (isImeComposing(e)) return;
              if (e.key === "Enter" && duplicateName.trim()) {
                handleDuplicate();
              }
            }}
          />
          {duplicateError && (
            <p role="alert" className="mt-2 text-sm text-red-400">
              {duplicateError}
            </p>
          )}
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => modals.close("duplicate")}
            className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleDuplicate}
            disabled={!duplicateName.trim() || duplicating}
            className="flex-1 px-4 py-2 text-sm bg-retro-cyan/20 border border-retro-cyan rounded text-retro-cyan hover:bg-retro-cyan/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {duplicating ? "Duplicating..." : "Duplicate"}
          </button>
        </div>
      </Modal>

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("delete-confirm")}
        {...deleteItemsQuestion([characterSet?.metadata.name ?? "this character set"], "character sets", plainQuote)}
        variant="danger"
        isLoading={deleting}
        busyLabel="Deleting..."
        onConfirm={handleDelete}
        onCancel={() => modals.close("delete-confirm")}
      />

      {/* Asked before New Set, Import Set or Export Set leaves unsaved changes */}
      {leaveAsk && (
        <ConfirmDialog
          isOpen
          title={leaveAsk.title}
          message={leaveAsk.message}
          variant={leaveAsk.saveLabel ? "info" : "warning"}
          confirmLabel={leaveAsk.saveLabel ?? leaveAsk.continueLabel}
          onConfirm={leaveAsk.saveLabel ? saveAndLeave : leaveWithoutSaving}
          secondaryLabel={leaveAsk.saveLabel ? leaveAsk.continueLabel : undefined}
          onSecondary={leaveWithoutSaving}
          onCancel={closeLeaveQuestion}
        />
      )}

      {/* Reset confirmation dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("reset-confirm")}
        title={RESET_QUESTION.title}
        message={RESET_QUESTION.message}
        confirmLabel={RESET_QUESTION.confirmLabel}
        variant="warning"
        onConfirm={confirmReset}
        onCancel={() => modals.close("reset-confirm")}
      />

      {/* Clear history confirmation dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("clear-history-confirm")}
        title={CLEAR_HISTORY_QUESTION.title}
        message={CLEAR_HISTORY_QUESTION.message}
        confirmLabel={CLEAR_HISTORY_QUESTION.confirmLabel}
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={confirmClearHistory}
        onCancel={() => modals.close("clear-history-confirm")}
      />

      {/* Delete character confirmation dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("delete-character-confirm")}
        title={editor.selectedIndices.size > 1 ? "Delete Characters?" : "Delete Character?"}
        message={
          editor.selectedIndices.size > 1
            ? `Are you sure you want to delete ${editor.selectedIndices.size} selected characters? Undo brings them back.`
            : "Are you sure you want to delete this character? Undo brings it back."
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={confirmDeleteCharacters}
        onCancel={() => modals.close("delete-character-confirm")}
      />
    </>
  );
}
