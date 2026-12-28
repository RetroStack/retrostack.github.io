'use client';

/**
 * Output Panel Component
 * ======================
 *
 * Tabbed container for displaying compilation results:
 * - JEDEC: Formatted output file
 * - Fuse Table: Visual fuse matrix
 * - Pin Table: Pin assignments
 * - Chip: Visual chip diagram
 */

import { useState, type RefObject } from 'react';
import { useTabList } from '@/core/hooks/useTabList';
import type { CompileResult, CompileFailure, CompilerError } from '@/tools/gal/lib/compiler/types';
import { formatCount } from '@/core/lib/utils/formatting';
import { jedecOutput } from '@/tools/gal/lib/jedecOutput';
import { GAL_OUTPUT_TAB_IDS, GAL_OUTPUT_TAB_LABELS, type GalOutputTab } from '@/tools/gal/lib/outputTabs';
import { JedecViewer } from './JedecViewer';
import { FuseMatrixViewer } from './FuseMatrixViewer';
import { PinTable } from './PinTable';
import { ChipVisualizer } from '@/tools/gal/components/visualizer/ChipVisualizer';
import { ChipInternalsViewer, type InternalsZoomHandle } from '@/tools/gal/components/chip-internals/ChipInternalsViewer';

interface OutputPanelProps {
  result: CompileResult | CompileFailure | null;
  isCompiling: boolean;
  /**
   * The last compile that succeeded. While `result` is a failure the tabs go
   * on showing this build, under a strip with the errors; without one, the
   * errors are all there is to show.
   */
  lastGood?: CompileResult | null;
  /** Show a line of the source in the editor: makes each error's line a button. */
  onRevealLine?: (line: number, column: number) => void;
  /** The tab to show, for a page that drives it; otherwise the panel keeps its own. */
  activeTab?: GalOutputTab;
  onTabChange?: (tab: GalOutputTab) => void;
  /** Receives the internals view's zoom controls while that view is shown. */
  internalsZoomRef?: RefObject<InternalsZoomHandle | null>;
  /** Whether the JEDEC file carries its security fuse, for a page that holds it; otherwise the panel keeps its own, off. */
  securityFuse?: boolean;
  onSecurityFuseChange?: (on: boolean) => void;
  /**
   * A .jed file opened to look at: `result` is then the design read from its
   * fuses. The panel says whose output this is and gives the way back, and
   * the file is shown as it is, so the security fuse's switch is not offered.
   */
  openedFile?: OpenedFile;
}

export interface OpenedFile {
  /** The file's name, as it was given. */
  name: string;
  /** What is to be said of the file besides, if anything. */
  note: string | null;
  /** Whether the file sets the security fuse. */
  securityFuse: boolean;
  onClose: () => void;
}

const TABS = GAL_OUTPUT_TAB_IDS.map((id) => ({ id, label: GAL_OUTPUT_TAB_LABELS[id] }));

export function OutputPanel({
  result,
  isCompiling,
  lastGood = null,
  onRevealLine,
  activeTab: controlledTab,
  onTabChange,
  internalsZoomRef,
  securityFuse: controlledFuse,
  onSecurityFuseChange,
  openedFile,
}: OutputPanelProps) {
  const [ownFuse, setOwnFuse] = useState(false);
  const securityFuse = controlledFuse ?? ownFuse;
  const setSecurityFuse = (on: boolean) => {
    setOwnFuse(on);
    onSecurityFuseChange?.(on);
  };
  const [ownTab, setOwnTab] = useState<GalOutputTab>('jedec');
  const activeTab = controlledTab ?? ownTab;
  const setActiveTab = (tab: GalOutputTab) => {
    setOwnTab(tab);
    onTabChange?.(tab);
  };

  /**
   * The errors, one to a row. A line is a button to it where the page has an
   * editor to show it in: it was a number to read and then go and find.
   */
  const errorList = (errors: CompileFailure['errors'], className: string) => (
    <ul data-gal-errors className={className}>
      {errors.map((error: CompilerError, index) => (
        <li key={index}>
          {onRevealLine ? (
            <>
              <button
                type="button"
                onClick={() => onRevealLine(error.line, error.column)}
                title={`Show line ${error.line} in the editor`}
                className="text-status-error underline decoration-dotted underline-offset-2 hover:text-text-primary transition-colors"
              >
                Line {error.line}
              </button>
              <span className="text-status-error">:</span>
            </>
          ) : (
            <span className="text-status-error">Line {error.line}:</span>
          )}{' '}
          <span className="text-text-secondary">{error.message}</span>
        </li>
      ))}
    </ul>
  );

  /**
   * Render error messages.
   */
  const renderErrors = (errors: CompileFailure['errors']) => (
    <div className="h-full overflow-auto p-4 bg-retro-navy/50">
      <h3 className="text-status-error font-semibold mb-4">Compilation Errors</h3>
      {errorList(errors, 'space-y-2 text-sm')}
    </div>
  );

  /**
   * The build the tabs show. A source that stops compiling keeps the last
   * one that did: every tab used to become the list of errors on each key
   * pressed, which took the fuse table from under the eye reading it and the
   * Internals view's zoom with it.
   */
  const failure = result && !result.success ? result : null;
  const design: CompileResult | null = result?.success ? result : failure && !openedFile ? lastGood : null;

  /**
   * Render loading state.
   */
  const renderLoading = () => (
    <div className="h-full flex items-center justify-center bg-retro-navy/50">
      <div className="text-text-muted">Compiling...</div>
    </div>
  );

  /**
   * Render empty state.
   */
  const renderEmpty = () => (
    <div className="h-full flex items-center justify-center bg-retro-navy/50">
      <div className="text-text-muted text-center">
        <p className="mb-2">No output yet</p>
        <p className="text-sm">Edit the source code to compile</p>
      </div>
    </div>
  );

  /**
   * Render tab content.
   */
  /**
   * The arrow keys (and Home/End) move between tabs, as a tablist is expected to.
   *
   * Without this the strip was five plain buttons: five tab stops in front of
   * the output, no `aria-selected`, and selection signalled by colour alone.
   */
  const { tabListProps, getTabProps, getPanelProps } = useTabList({
    tabs: TABS,
    activeTab,
    onSelect: (id) => setActiveTab(id as GalOutputTab),
    idPrefix: 'gal',
  });

  const renderContent = () => {
    // The previous result stays on screen while a recompile runs.
    //
    // Returning the loading state here unconditionally unmounted the whole
    // content area on every keystroke, and `ChipInternalsViewer` gates its
    // fit-to-view on a ref that dies with the component — so its zoom dropped
    // from 169% back to 86% each time a character was typed, and panning around
    // the chip while editing was impossible. The tab strip already says
    // "Compiling..." while it runs, so nothing is hidden by leaving the last
    // result up.
    if (isCompiling && !result) {
      return renderLoading();
    }

    if (!result) {
      return renderEmpty();
    }

    if (!design) {
      return renderErrors(failure ? failure.errors : []);
    }

    return renderDesign(design);
  };

  const renderDesign = (result: CompileResult) => {
    switch (activeTab) {
      case 'jedec': {
        // The file as it would leave the page: the compile's own, or that with its security fuse set.
        // A file that was opened is shown as it is, its fuse as the file has it.
        const file = openedFile ? { text: result.jedecText, fuseChecksum: result.fuseChecksum, fileChecksum: result.fileChecksum } : jedecOutput(result, securityFuse);
        return (
          <JedecViewer
            jedecText={file.text}
            fuseChecksum={file.fuseChecksum}
            fileChecksum={file.fileChecksum}
            galType={result.galType}
            securityFuse={openedFile ? openedFile.securityFuse : securityFuse}
            onSecurityFuseChange={openedFile ? undefined : setSecurityFuse}
          />
        );
      }

      case 'fuse':
        return (
          <FuseMatrixViewer
            galType={result.galType}
            jedec={result.jedec}
            olmcConfigs={result.olmcConfigs}
            pinInfo={result.pinInfo}
          />
        );

      case 'pin':
        return (
          <PinTable
            pinInfo={result.pinInfo}
            galType={result.galType}
            mode={result.mode}
          />
        );

      case 'chip':
        return (
          <ChipVisualizer
            galType={result.galType}
            pinInfo={result.pinInfo}
            olmcConfigs={result.olmcConfigs}
          />
        );

      case 'internals':
        return (
          <ChipInternalsViewer
            // A design for another device is another drawing: it mounts
            // afresh, and so fits itself and lets go of the hover. The view
            // fits once, on mounting, and a GAL22V10 loaded over a GAL16V8
            // kept the smaller chip's scale, its lower half off the screen.
            // Within one device the zoom stays, as an edit needs it to.
            key={result.galType}
            galType={result.galType}
            mode={result.mode}
            jedec={result.jedec}
            pinInfo={result.pinInfo}
            olmcConfigs={result.olmcConfigs}
            zoomRef={internalsZoomRef}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="h-full flex flex-col bg-retro-navy/50">
      {/*
        Whose output this is, while it is not the source's. The tabs below look
        the same for a file as for a compile, so it is said above them, with the
        way back beside it.
      */}
      {openedFile && (
        <div
          data-gal-opened-file
          role="status"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 text-xs border-b border-retro-cyan/40 bg-retro-cyan/10 text-text-secondary"
        >
          <p className="min-w-0">
            Showing <span className="font-mono break-all text-text-primary">{openedFile.name}</span>, read back from its fuses. Pins are named by their
            numbers, and the source is as it was.
            {openedFile.note && <span className="block text-retro-amber-text">{openedFile.note}</span>}
          </p>
          <button
            type="button"
            onClick={openedFile.onClose}
            className="shrink-0 px-3 py-1 rounded bg-retro-grid/30 hover:bg-retro-grid/50 text-text-primary transition-colors"
          >
            Back to the Source
          </button>
        </div>
      )}

      {/*
        Tab bar. `overflow-x-auto` plus `shrink-0` on each tab is what makes the
        later tabs reachable: the strip is 435px of content inside a 195px pane on
        a phone, and with neither of those it simply clipped - Pin Table, Chip
        Diagram and Internals all started past the right edge of the viewport, and
        `body { overflow-x: hidden }` meant no wheel or swipe could reach them.
      */}
      <div
        data-gal-tabs
        {...tabListProps}
        aria-label="Compiler output"
        className="flex border-b border-retro-grid/50 bg-retro-navy overflow-x-auto"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            // One stop for the whole strip, then the arrow keys move within it
            {...getTabProps(tab.id)}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`shrink-0 whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'text-retro-cyan border-b-2 border-retro-cyan bg-retro-navy/50'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}

        {/*
          Compilation status. These were three independent conditions, so a
          recompile of an already-good design rendered "Compiling..." and
          "Compiled" side by side - and the extra width wrapped the tab labels to
          two lines, making the whole strip jump on every keystroke. Compiling now
          wins outright, because it is the only one of the three that is about
          right now rather than about the last result.
        */}
        <div className="ml-auto shrink-0 whitespace-nowrap px-4 py-2 text-sm text-text-muted flex items-center gap-2">
          {openedFile ? (
            <>
              <span className="w-2 h-2 bg-retro-cyan rounded-full" />
              <span>From a file</span>
            </>
          ) : isCompiling ? (
            <>
              <span className="w-2 h-2 bg-status-warn rounded-full animate-pulse" />
              <span>Compiling...</span>
            </>
          ) : result?.success ? (
            <>
              <span className="w-2 h-2 bg-status-ok rounded-full" />
              <span>Compiled</span>
            </>
          ) : result ? (
            <>
              <span className="w-2 h-2 bg-status-error rounded-full" />
              <span>{result.errors.length} error(s)</span>
            </>
          ) : null}
        </div>
      </div>

      {/*
        The errors of a source that compiled before, over the build it made
        then. Short, and scrolled within itself: the build under it is what
        the strip is there to keep in view.
      */}
      {failure && design && (
        <div
          data-gal-error-strip
          role="group"
          aria-label="Compilation errors"
          className="shrink-0 max-h-28 overflow-auto px-4 py-1.5 text-xs border-b border-status-error/40 bg-status-error/10"
        >
          <p className="text-text-primary">Showing the last successful build · {formatCount(failure.errors.length, 'error')}</p>
          {errorList(failure.errors, 'mt-1 space-y-0.5')}
        </div>
      )}

      {/* Tab content */}
      <div {...getPanelProps(activeTab)} className="flex-1 overflow-hidden">
        {renderContent()}
      </div>
    </div>
  );
}
