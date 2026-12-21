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
import type { CompileResult, CompileFailure } from '@/tools/gal/lib/compiler/types';
import { GAL_OUTPUT_TAB_IDS, GAL_OUTPUT_TAB_LABELS, type GalOutputTab } from '@/tools/gal/lib/outputTabs';
import { JedecViewer } from './JedecViewer';
import { FuseMatrixViewer } from './FuseMatrixViewer';
import { PinTable } from './PinTable';
import { ChipVisualizer } from '@/tools/gal/components/Visualizer/ChipVisualizer';
import { ChipInternalsViewer, type InternalsZoomHandle } from '@/tools/gal/components/chip-internals/ChipInternalsViewer';

interface OutputPanelProps {
  result: CompileResult | CompileFailure | null;
  isCompiling: boolean;
  /** The tab to show, for a page that drives it; otherwise the panel keeps its own. */
  activeTab?: GalOutputTab;
  onTabChange?: (tab: GalOutputTab) => void;
  /** Receives the internals view's zoom controls while that view is shown. */
  internalsZoomRef?: RefObject<InternalsZoomHandle | null>;
}

const TABS = GAL_OUTPUT_TAB_IDS.map((id) => ({ id, label: GAL_OUTPUT_TAB_LABELS[id] }));

export function OutputPanel({ result, isCompiling, activeTab: controlledTab, onTabChange, internalsZoomRef }: OutputPanelProps) {
  const [ownTab, setOwnTab] = useState<GalOutputTab>('jedec');
  const activeTab = controlledTab ?? ownTab;
  const setActiveTab = (tab: GalOutputTab) => {
    setOwnTab(tab);
    onTabChange?.(tab);
  };

  /**
   * Render error messages.
   */
  const renderErrors = (errors: CompileFailure['errors']) => (
    <div className="h-full overflow-auto p-4 bg-retro-navy/50">
      <h3 className="text-status-error font-semibold mb-4">Compilation Errors</h3>
      <ul className="space-y-2">
        {errors.map((error, index) => (
          <li key={index} className="text-sm">
            <span className="text-status-error">Line {error.line}:</span>{' '}
            <span className="text-text-secondary">{error.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );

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
   * Left/Right (and Home/End) move between tabs, as a tablist is expected to.
   *
   * Without this the strip was five plain buttons: five tab stops in front of
   * the output, no `aria-selected`, and selection signalled by colour alone.
   */
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();

    const current = TABS.findIndex((t) => t.id === activeTab);
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? TABS.length - 1
          : (current + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;

    setActiveTab(TABS[next].id);
    document.getElementById(`gal-tab-${TABS[next].id}`)?.focus();
  };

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

    if (!result.success) {
      return renderErrors(result.errors);
    }

    switch (activeTab) {
      case 'jedec':
        return (
          <JedecViewer
            jedecText={result.jedecText}
            fuseChecksum={result.fuseChecksum}
            fileChecksum={result.fileChecksum}
            galType={result.galType}
          />
        );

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
        Tab bar. `overflow-x-auto` plus `shrink-0` on each tab is what makes the
        later tabs reachable: the strip is 435px of content inside a 195px pane on
        a phone, and with neither of those it simply clipped - Pin Table, Chip
        Diagram and Internals all started past the right edge of the viewport, and
        `body { overflow-x: hidden }` meant no wheel or swipe could reach them.
      */}
      <div
        data-gal-tabs
        role="tablist"
        aria-label="Compiler output"
        className="flex border-b border-retro-grid/50 bg-retro-navy overflow-x-auto"
        onKeyDown={handleTabKeyDown}
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`gal-tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            aria-controls={`gal-panel-${tab.id}`}
            // Roving tabindex: one stop for the whole strip, then the arrow keys
            // move within it. Five separate tab stops in front of the output is
            // what a list of plain buttons costs a keyboard user.
            tabIndex={activeTab === tab.id ? 0 : -1}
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
          {isCompiling ? (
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

      {/* Tab content */}
      <div
        role="tabpanel"
        id={`gal-panel-${activeTab}`}
        aria-labelledby={`gal-tab-${activeTab}`}
        className="flex-1 overflow-hidden"
      >
        {renderContent()}
      </div>
    </div>
  );
}

export default OutputPanel;
