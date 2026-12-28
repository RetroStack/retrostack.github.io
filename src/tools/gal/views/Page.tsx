'use client';

import { createLogger } from '@/core/lib/log';
import '@/tools/gal/styles/gal.css';
/**
 * GAL Assembler - GAL compiler view
 * =====================================
 *
 * Main page component that combines:
 * - Monaco editor with GAL syntax highlighting
 * - Debounced auto-compilation (useCompiler)
 * - Output panel with JEDEC, fuse matrix, and chip visualization
 */

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { CodeEditor, type CodeEditorHandle } from '@/tools/gal/components/editor/CodeEditor';
import { OutputPanel } from '@/tools/gal/components/output/OutputPanel';
import { CompileStatus } from '@/tools/gal/components/output/CompileStatus';
import { Examples } from '@/tools/gal/components/sidebar/Examples';
import { useCompiler } from '@/tools/gal/hooks/useCompiler';
import { GAL_SOURCE_TYPE_ID, GAL_STORAGE_KEY_SECURITY_FUSE, GAL_STORAGE_KEY_SOURCE } from '@/tools/gal/lib/storage/keys';
import { useToast } from '@/core/components/toast/useToast';
import { SITE_CONFIG } from '@/core/lib/constants';
import { createLocalStorageWrapper } from '@/core/lib/storage/interfaces';
import { storageFailure } from '@/core/lib/storage/storageErrors';
import { EXAMPLES, isOwnDesign } from '@/tools/gal/lib/examples';
import { pldFileName } from '@/tools/gal/lib/files';
import { assertJedecSize, openJedec, type OpenedJedec } from '@/tools/gal/lib/openedJedec';
import { NotAGalSource, useGalFile } from '@/tools/gal/views/useGalFile';
import { DocumentFileBar } from '@/core/vfs/components/DocumentFileBar';
import { FileFromLink } from '@/core/vfs/components/FileFromLink';
import type { SaveFileTarget } from '@/core/vfs/components/SaveFileDialog';
import { describeVfsError } from '@/core/vfs/lib/errors';
import { REPLACE_SOURCE } from '@/tools/gal/lib/agent/specs';
import { ConfirmDialog } from '@/core/components/ConfirmDialog';
import { triggerDownload } from '@/core/lib/download';
import type { GalOutputTab } from '@/tools/gal/lib/outputTabs';
import type { InternalsZoomHandle } from '@/tools/gal/components/chip-internals/ChipInternalsViewer';
import { useGalAgentTools } from '@/tools/gal/views/useGalAgentTools';
import { ToolLayout } from '@/layout/ToolLayout';
import { EditorStatusBar } from '@/core/editor/sections/EditorStatusBar';
import { FileWithLinesIcon, FolderOpenIcon, SaveIcon } from '@/core/components/icons/FileIcons';
import type { ToolbarItem } from '@/core/components/ResponsiveToolbar';

// Default to first example
const DEFAULT_CODE = EXAMPLES[0].code;

const sourceStorage = createLocalStorageWrapper();

/**
 * The source from the previous visit, or the first built-in example.
 *
 * Read lazily during the first render rather than in an effect. An effect would
 * mean setting state synchronously on mount, which cascades a second render and
 * is what the react-hooks rule warns about; it would also show the default for
 * one frame before swapping. Safe against hydration here because Monaco renders
 * a loading placeholder on the server, so the source never reaches prerendered
 * HTML and there is nothing for the client to disagree with.
 */
function readStoredSource(): string {
  // A restricted context (private mode, blocked storage) reads as nothing
  // stored, which just means the default example.
  const saved = sourceStorage.getItem(GAL_STORAGE_KEY_SOURCE);
  return saved !== null && saved !== '' ? saved : DEFAULT_CODE;
}

/**
 * Whether the last visit left the security fuse set. Read as the source is:
 * the JEDEC view is drawn only once a compile has run in the browser, so the
 * server's HTML has nothing of it to disagree with.
 */
function readStoredSecurityFuse(): boolean {
  return sourceStorage.getItem(GAL_STORAGE_KEY_SECURITY_FUSE) === 'true';
}

export function Page() {
  const [source, setSourceState] = useState(readStoredSource);
  const { result, isCompiling, compile, lastGood, forgetLastGood } = useCompiler(source, { debounceMs: 300 });
  /** The editor, for an error's line to be shown in. */
  const editor = useRef<CodeEditorHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jedecInputRef = useRef<HTMLInputElement>(null);

  /**
   * A .jed file opened to look at. The output tabs show the design read from
   * its fuses in place of the compile, until the file is closed or the source
   * is written: an edit, an example, a .pld or an agent's call each go back to
   * the output of the source, which is what they are about. The source itself
   * is never touched by a file that is looked at.
   */
  const [openedJedec, setOpenedJedec] = useState<OpenedJedec | null>(null);
  const closeJedec = useCallback(() => setOpenedJedec(null), []);
  const loadSource = useCallback((next: string) => {
    setOpenedJedec(null);
    setSourceState(next);
  }, []);

  /**
   * The file in Files the source belongs to, if it has one. The source is
   * written in two ways, and they are not the same to a file: an edit leaves
   * the file open and unsaved, and a new document (an example, a .pld from
   * this computer) is no file's, so none is open after it.
   */
  /**
   * Another document in the editor: a file from Files, an example, a .pld.
   * The build that stays on screen under a source's errors is the build of
   * that source as it was, so it does not outlast the document.
   */
  const loadOtherSource = useCallback(
    (next: string) => {
      forgetLastGood();
      loadSource(next);
    },
    [forgetLastGood, loadSource],
  );
  const file = useGalFile({ source, loadSource: loadOtherSource });
  const { edited: fileEdited, forget: forgetFile } = file;
  const setSource = useCallback(
    (next: string) => {
      loadSource(next);
      fileEdited(next);
    },
    [loadSource, fileEdited],
  );
  const loadDocument = useCallback(
    (next: string) => {
      loadOtherSource(next);
      forgetFile();
    },
    [loadOtherSource, forgetFile],
  );
  /** Whether replacing the source loses a design: one somebody wrote, that no file in Files holds as it is. */
  const designAtRisk = isOwnDesign(source) && !file.savedInFile;
  const [outputTab, setOutputTab] = useState<GalOutputTab>('jedec');
  const internalsZoom = useRef<InternalsZoomHandle | null>(null);

  /**
   * The security fuse is a choice about the part, so it is kept between
   * visits. A browser that will not keep it still sets it for this one.
   */
  const [securityFuse, setSecurityFuseState] = useState(readStoredSecurityFuse);
  const setSecurityFuse = useCallback((on: boolean) => {
    setSecurityFuseState(on);
    try {
      sourceStorage.setItem(GAL_STORAGE_KEY_SECURITY_FUSE, String(on));
    } catch (error) {
      createLogger('gal').warn('the security fuse setting could not be saved', error);
    }
  }, []);

  useGalAgentTools({ source, setSource, loadDocument, file, result, lastGood, isCompiling, compile, outputTab, setOutputTab, internalsZoom, securityFuse, openedJedec, showJedec: setOpenedJedec });

  /**
   * Persist on every change.
   *
   * This browser's copy is the only one there is, so a save that fails is said:
   * once while it keeps failing, and never for the source the page opened
   * with, which is not the user's work yet. The edit itself is not interrupted.
   */
  const { error: showError } = useToast();
  const opened = useRef(source);
  const saveFailing = useRef(false);
  useEffect(() => {
    try {
      sourceStorage.setItem(GAL_STORAGE_KEY_SOURCE, source);
      saveFailing.current = false;
    } catch (error) {
      if (source === opened.current || saveFailing.current) return;
      saveFailing.current = true;
      const failure = storageFailure(error);
      createLogger('gal').error('the source could not be saved', error);
      showError(
        `This source is not being saved in this browser: ${failure.ok ? 'the save failed.' : failure.message} Copy it out of the editor to keep it.`,
      );
    }
  }, [source, showError]);

  /** What waits for the user's answer before it replaces a design that would be lost: an example, a file in Files, or a .pld from this computer. */
  const [pending, setPending] = useState<{ kind: 'example'; code: string } | { kind: 'file'; id: string } | { kind: 'pld'; name: string; text: string } | null>(null);

  /** Open a `.pld` file. Export existed; there was no way back in. */
  const handleOpenFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset first so choosing the same file twice in a row still fires.
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      // Asked about first where a design would be lost, as an example is: it replaced one with no question.
      if (text !== source && designAtRisk) setPending({ kind: 'pld', name: file.name, text });
      else loadDocument(text);
    } catch (error) {
      // Unreadable file: leave the editor as it was rather than blanking it,
      // and say so. Nothing at all happened, and the user was left to guess.
      const reason = error instanceof Error && error.message ? `: ${error.message}` : '.';
      showError(`"${file.name}" could not be read, so the source is as it was${reason}`);
    }
  }, [showError, loadDocument, source, designAtRisk]);

  /** Open a `.jed` file to look at. JEDEC files were written and could not be read. */
  const handleOpenJedec = useCallback(() => {
    jedecInputRef.current?.click();
  }, []);

  const handleJedecChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      // Refused by its size before any of it is read.
      assertJedecSize(file.size);
      setOpenedJedec(openJedec(file.name, await file.text()));
    } catch (error) {
      // The output stays what it was, and the file is told what is wrong with it.
      const reason = error instanceof Error && error.message ? error.message : 'It could not be read.';
      showError(`"${file.name}" was not opened. ${reason}`);
    }
  }, [showError]);

  /**
   * Extract pin names for autocomplete.
   */
  const pinNames = useMemo(() => {
    if (!result?.success) return [];
    return result.pinInfo
      .filter((pin) => !['GND', 'VCC', 'NC'].includes(pin.name))
      .map((pin) => pin.name);
  }, [result]);

  /** Save the source as a `.pld` file. A file could be opened and not saved. */
  const handleSaveFile = useCallback(() => {
    triggerDownload(new Blob([source], { type: 'text/plain' }), pldFileName(result?.success ? result.galType : undefined));
  }, [source, result]);

  /**
   * Handle loading an example.
   *
   * The page keeps one copy of the source, so an example asks before it
   * replaces a design that is nobody's example: that design would be gone.
   */
  const { success: showSuccess } = useToast();
  const handleSelectExample = useCallback((code: string) => {
    if (code !== source && designAtRisk) setPending({ kind: 'example', code });
    else loadDocument(code);
  }, [source, designAtRisk, loadDocument]);

  /**
   * Open a GAL source from Files: read it, then take it as the document. A
   * file that cannot be opened is said, and the source is as it was.
   */
  const { read: readFile, take: takeFile, save: saveFile } = file;
  const openFromFiles = useCallback(
    async (id: string, announce: boolean) => {
      try {
        const opened = await readFile(id);
        takeFile(opened);
        if (announce) showSuccess(`Opened "${opened.node.name}"`);
      } catch (error) {
        showError(error instanceof NotAGalSource ? error.message : describeVfsError(error, 'That file could not be opened.'));
      }
    },
    [readFile, takeFile, showSuccess, showError],
  );
  /** From the bar's Open and from a link in Files: asked about first where a design would be lost. */
  const requestOpenFile = useCallback(
    (id: string) => {
      if (designAtRisk) setPending({ kind: 'file', id });
      else void openFromFiles(id, false);
    },
    [designAtRisk, openFromFiles],
  );
  const confirmPending = useCallback(() => {
    if (pending === null) return;
    setPending(null);
    if (pending.kind === 'file') {
      void openFromFiles(pending.id, true);
      return;
    }
    if (pending.kind === 'pld') {
      loadDocument(pending.text);
      showSuccess(`Opened "${pending.name}"`);
      return;
    }
    loadDocument(pending.code);
    const name = EXAMPLES.find((example) => example.code === pending.code)?.name;
    showSuccess(name ? `Loaded "${name}"` : 'Example loaded');
  }, [pending, showSuccess, loadDocument, openFromFiles]);

  /** Save and Save As, to Files. A save that is refused says why; one that lands shows in the bar. */
  const handleSaveToFiles = useCallback((target: SaveFileTarget | null) => void saveFile(target), [saveFile]);
  const fileError = file.document.error;
  useEffect(() => {
    if (fileError) showError(fileError.message);
  }, [fileError, showError]);

  /**
   * Extract errors for editor markers.
   */
  const errors = useMemo(() => {
    if (!result) return [];
    if (result.success) return [];
    return result.errors;
  }, [result]);

  /**
   * The header controls, as toolbar entries.
   *
   * "Open .pld", "Save .pld" and "Open .jed" are ordinary actions. Examples and the repository link render
   * their own markup - a dropdown and an anchor - so they ride along as custom
   * items, which keeps them inside the toolbar's collapse behaviour instead of
   * pinning the row open on a phone.
   */
  const toolbarItems: ToolbarItem[] = useMemo(
    () => [
      {
        id: 'open-pld',
        label: 'Open .pld',
        tooltip: 'Open a .pld source file from this computer',
        icon: <FolderOpenIcon className="w-4 h-4" />,
        onClick: handleOpenFile,
        priority: 3,
      },
      {
        id: 'save-pld',
        label: 'Save .pld',
        tooltip: 'Download the source as a .pld file',
        icon: <SaveIcon className="w-4 h-4" />,
        onClick: handleSaveFile,
        priority: 3,
      },
      {
        id: 'open-jed',
        label: 'Open .jed',
        tooltip: 'Open a JEDEC file to look at; the source is not changed',
        icon: <FileWithLinesIcon className="w-4 h-4" />,
        onClick: handleOpenJedec,
        priority: 2,
      },
      {
        type: 'custom',
        id: 'examples',
        label: 'Examples',
        content: <Examples onSelectExample={handleSelectExample} />,
        width: 140,
        priority: 2,
      },
      { type: 'separator', id: 'sep-links' },
      {
        type: 'custom',
        id: 'repository',
        label: 'Source repository',
        width: 40,
        priority: 0,
        content: (
          <a
            href={SITE_CONFIG.repository}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Source repository on GitHub"
            className="touch-target flex items-center justify-center p-2 rounded-md text-text-muted hover:text-retro-cyan hover:bg-retro-purple/30 transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
              />
            </svg>
          </a>
        ),
      },
    ],
    [handleOpenFile, handleSaveFile, handleOpenJedec, handleSelectExample],
  );

  return (
    <ToolLayout
      title="GAL Assembler"
      toolName="GAL Assembler"
      toolNameShort="GAL"
      toolbar={toolbarItems}
      className="gal-root"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pld,.PLD,text/plain"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={jedecInputRef}
        type="file"
        accept=".jed,.JED,.jedec,text/plain"
        onChange={handleJedecChange}
        className="hidden"
      />
      <FileFromLink onFile={requestOpenFile} />
      <ConfirmDialog
        isOpen={pending !== null}
        title={REPLACE_SOURCE.title}
        message={REPLACE_SOURCE.message}
        confirmLabel={REPLACE_SOURCE.confirmLabel}
        variant="warning"
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />

      <div className="h-full flex flex-col min-h-0">
        {/*
          Main content - split pane.

          Stacked below `lg`, side by side above it. The hard 50/50 gave each pane
          195px on a 390px screen: source lines were truncated mid-token
          (`wordWrap` is off), every `*L...` fuse line was cut (`whitespace-pre`),
          and the Examples button measured at x = -56. The page had no breakpoints
          anywhere.

          `data-gal-split` is the hook the layout spec measures the two panes
          through; it used to find this element by its Tailwind classes, which
          this restyle would have broken silently.
        */}
        <div data-gal-split className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Editor pane */}
          <div className="h-1/2 lg:h-auto lg:w-1/2 flex flex-col border-b lg:border-b-0 lg:border-r border-retro-grid/50 min-h-0">
            {/*
              The source's file in Files: its name, whether the source differs from it, and Open, Save and
              Save As there. Until the source has a file, the strip says what it always said.
            */}
            <div className="px-4 py-1.5 bg-retro-navy/50 border-b border-retro-grid/50 text-sm text-text-muted">
              <DocumentFileBar
                document={file.document}
                typeId={GAL_SOURCE_TYPE_ID}
                onOpen={(node) => requestOpenFile(node.id)}
                onSave={handleSaveToFiles}
                untitledName="Source Code (*.pld)"
              />
            </div>
            <div className="flex-1 min-h-0">
              <CodeEditor
                ref={editor}
                value={source}
                onChange={setSource}
                errors={errors}
                pinNames={pinNames}
              />
            </div>
          </div>

          {/* Output pane */}
          <div className="h-1/2 lg:h-auto lg:w-1/2 flex flex-col min-h-0">
            <div className="px-4 py-2 bg-retro-navy/50 border-b border-retro-grid/50 text-sm text-text-muted flex items-center justify-between gap-3">
              <span>Output</span>
              <CompileStatus
                result={openedJedec ? openedJedec.design : result}
                isCompiling={openedJedec ? false : isCompiling}
                fromFile={openedJedec !== null}
              />
            </div>
            <div className="flex-1 min-h-0">
              <OutputPanel
                result={openedJedec ? openedJedec.design : result}
                lastGood={openedJedec ? null : lastGood}
                onRevealLine={(line, column) => editor.current?.revealLine(line, column)}
                isCompiling={openedJedec ? false : isCompiling}
                activeTab={outputTab}
                onTabChange={setOutputTab}
                internalsZoomRef={internalsZoom}
                securityFuse={securityFuse}
                onSecurityFuseChange={setSecurityFuse}
                openedFile={
                  openedJedec
                    ? { name: openedJedec.name, note: openedJedec.note, securityFuse: openedJedec.securityFuse, onClose: closeJedec }
                    : undefined
                }
              />
            </div>
          </div>
        </div>

        <EditorStatusBar
          layout="spread"
          leftSlot={
            <span className="text-xs text-text-muted">
              GAL Assembler - TypeScript GAL compiler based on{' '}
              <a
                href="https://github.com/daveho/GALasm"
                target="_blank"
                rel="noopener noreferrer"
                className="text-text-secondary hover:text-retro-cyan transition-colors"
              >
                GALasm
              </a>
            </span>
          }
          rightSlot={
            <span className="text-xs text-text-muted whitespace-nowrap">
              Supported: GAL16V8, GAL20V8, GAL22V10, GAL20RA10
            </span>
          }
        />
      </div>
    </ToolLayout>
  );
}
