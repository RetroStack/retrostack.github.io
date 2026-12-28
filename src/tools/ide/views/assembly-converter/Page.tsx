"use client";

import { useEffect, useCallback, useRef, useMemo } from "react";
import { ToolLayout } from "@/layout/ToolLayout";
import { EditorStatusBar } from "@/core/editor/sections/EditorStatusBar";
import type { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { getAvailableVariants, isCrossCpuSupported } from "@/tools/ide/lib/core/converter/converter";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { formatCount } from "@/core/lib/utils/formatting";

import { copyToClipboard } from "@/tools/ide/lib/clipboard";
import ToastContainer from "@/tools/ide/components/ui/ToastContainer";
import { CONVERTER_EXAMPLES, loadConverterExample } from "@/tools/ide/lib/converter-examples";
import { downloadConverted, openConverterFile } from "@/tools/ide/lib/converter-files";
import { useAssemblyConverterAgentTools } from "@/tools/ide/views/assembly-converter/useAssemblyConverterAgentTools";
// Ensure CPUs are registered on load
registerAllCpus();

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function Page() {
  const store = useConverterStore();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  /** The file input behind Open. */
  const sourcePickerRef = useRef<HTMLInputElement>(null);
  useAssemblyConverterAgentTools();
  const availableVariants = getAvailableVariants();

  // Auto-convert on input changes (debounced).
  //
  // Reads the action off the store rather than closing over it. `useConverterStore()`
  // subscribes to the whole store, so `store` was a new object on every render — which made
  // scheduleConvert a new function on every render, which made the effect below re-run on
  // every render. doConvert() then wrote its result back to the store, re-rendering the
  // component and starting the cycle again: a self-sustaining convert every 300ms, forever,
  // with nobody touching the page.
  const scheduleConvert = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      useConverterStore.getState().doConvert();
    }, 300);
  }, []);

  useEffect(() => {
    scheduleConvert();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [store.inputSource, store.fromVariant, store.toVariant, scheduleConvert]);

  // Get variant list for a CPU
  /*
    Option lists for the dropdowns.

    `preserveOrder` on every one of them: these are written in an order that
    means something — CPU families, then syntaxes within a family — and the
    dropdown sorts alphabetically by default, which for a filter is right and
    here would be a regression the migration introduced silently.
  */
  const cpuOptions = useMemo(
    () => availableVariants.map((cpu) => ({ value: cpu.cpu, label: cpu.cpuName })),
    [availableVariants],
  );

  // Incompatible targets are listed and disabled rather than hidden, which is
  // what the native `<option disabled>` did: it tells the reader the CPU exists.
  const targetCpuOptions = useMemo(
    () =>
      availableVariants.map((cpu) => {
        const supported = isCrossCpuSupported(store.fromCpu, cpu.cpu);
        return {
          value: cpu.cpu,
          label: supported ? cpu.cpuName : `${cpu.cpuName} (incompatible)`,
          disabled: !supported,
        };
      }),
    [availableVariants, store.fromCpu],
  );

  const fromVariantOptions = useMemo(
    () =>
      (availableVariants.find((v) => v.cpu === store.fromCpu)?.variants ?? []).map((v) => ({
        value: v.variant as string,
        label: v.label,
      })),
    [availableVariants, store.fromCpu],
  );

  const toVariantOptions = useMemo(
    () =>
      (availableVariants.find((v) => v.cpu === store.toCpu)?.variants ?? []).map((v) => ({
        value: v.variant as string,
        label: v.label,
      })),
    [availableVariants, store.toCpu],
  );

  const exampleOptions = useMemo(
    () => CONVERTER_EXAMPLES.map((example, index) => ({ value: String(index), label: example.label })),
    [],
  );

  const handleAutoDetect = () => {
    store.autoDetect();
  };

  const handleSwap = () => {
    store.swapDirection();
  };

  const handleCopyOutput = () => {
    void copyToClipboard(store.outputSource, "Output copied");
  };

  /**
   * Toolbar entries.
   *
   * Only the two whole-document actions live up here. The From/Swap/To cluster
   * stays in a strip of its own below: it wraps onto extra rows on a narrow
   * screen, and folding it into the toolbar would push the whole cluster into
   * the overflow menu instead, which is harder to use, not easier.
   */
  const toolbarItems: ToolbarItem[] = [
    {
      type: "custom",
      id: "examples",
      label: "Load example",
      width: 200,
      priority: 1,
      content: (
        <SingleSelectDropdown
          value=""
          onChange={(index) => {
            const example = CONVERTER_EXAMPLES[Number(index)];
            if (example) loadConverterExample(example);
          }}
          options={exampleOptions}
          preserveOrder
          placeholder="Load example..."
          ariaLabel="Load example"
          className="min-w-[12rem]"
        />
      ),
    },
    { type: "separator", id: "sep-convert" },
    {
      type: "custom",
      id: "convert",
      label: "Convert",
      width: 110,
      priority: 3,
      content: (
        <button
          onClick={() => store.doConvert()}
          className="px-3 py-1 rounded text-xs font-medium bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50 hover:bg-retro-cyan/30 transition-colors"
        >
          Convert
        </button>
      ),
    },
  ];

  return (
    <ToolLayout
      title="Assembly Converter"
      toolName="Assembly Converter"
      toolNameShort="Converter"
      toolbar={toolbarItems}
    >
      <div className="h-full flex flex-col min-h-0">
        {/* From / Swap / To. Wraps rather than collapsing - see toolbarItems. */}
        <div className="flex flex-wrap items-center gap-3 px-4 py-2 border-b border-retro-grid/50 bg-retro-navy/50">
          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted uppercase tracking-wider">From</span>
            <SingleSelectDropdown
              value={store.fromCpu}
              onChange={(cpu) => store.setFromCpu(cpu)}
              options={cpuOptions}
              preserveOrder
              ariaLabel="Source CPU"
              className="min-w-[9rem]"
            />
            <SingleSelectDropdown
              value={store.fromVariant}
              onChange={(variant) => store.setFromVariant(variant as SyntaxVariant)}
              options={fromVariantOptions}
              preserveOrder
              ariaLabel="Source syntax"
              className="min-w-[11rem]"
            />
            <button
              onClick={handleAutoDetect}
              className="px-2 py-0.5 text-xs rounded bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 hover:text-text-primary transition-colors"
              title="Auto-detect input syntax"
            >
              Detect
            </button>
          </div>

          <button
            onClick={handleSwap}
            className="px-2 py-0.5 text-sm rounded bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 hover:text-text-primary transition-colors"
            title="Swap source and target"
          >
            &#x21C4;
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted uppercase tracking-wider">To</span>
            <SingleSelectDropdown
              value={store.toCpu}
              onChange={(cpu) => store.setToCpu(cpu)}
              options={targetCpuOptions}
              preserveOrder
              ariaLabel="Target CPU"
              className="min-w-[9rem]"
            />
            <SingleSelectDropdown
              value={store.toVariant}
              onChange={(variant) => store.setToVariant(variant as SyntaxVariant)}
              options={toVariantOptions}
              preserveOrder
              ariaLabel="Target syntax"
              className="min-w-[11rem]"
            />
          </div>
        </div>

        {/* Editor panels */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          {/* Source input */}
          <div className="flex flex-col flex-1 min-h-0 border-r border-retro-grid/50">
            <div className="flex items-center justify-between px-3 py-1 bg-retro-navy/50 border-b border-retro-grid/50">
              <span className="text-xs text-text-muted uppercase tracking-wider">Source</span>
              <div className="flex items-center gap-1">
                {/* A file from the user's own disk: the pane was paste-in alone. */}
                <button
                  onClick={() => sourcePickerRef.current?.click()}
                  className="text-xs text-text-muted hover:text-text-primary px-1 transition-colors"
                  title="Open a source file from this device"
                >
                  Open
                </button>
                <input
                  ref={sourcePickerRef}
                  type="file"
                  accept=".asm,.s,.a,.inc,.z80,.a80,.a65,.txt,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    // The picker forgets its choice, so that the same file can be opened again after an edit.
                    e.target.value = "";
                    if (file) void openConverterFile(file);
                  }}
                />
                <button
                  onClick={() => store.setInputSource("")}
                  className="text-xs text-text-muted hover:text-text-primary px-1 transition-colors"
                  title="Clear input"
                >
                  Clear
                </button>
              </div>
            </div>
            <textarea
              value={store.inputSource}
              onChange={e => store.setInputSource(e.target.value)}
              onPaste={() => {
                // Auto-detect on paste after a small delay for value to update
                setTimeout(() => store.autoDetect(), 50);
              }}
              placeholder="Paste or type assembly source code here..."
              aria-label="Assembly source"
              spellCheck={false}
              className="flex-1 min-h-0 resize-none bg-retro-dark text-text-primary font-mono text-sm p-3 outline-none placeholder:text-text-muted"
              style={{ tabSize: 8 }}
            />
          </div>

          {/* Output */}
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between px-3 py-1 bg-retro-navy/50 border-b border-retro-grid/50">
              <span className="text-xs text-text-muted uppercase tracking-wider">Output</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleCopyOutput}
                  className="text-xs text-text-muted hover:text-text-primary px-1 transition-colors disabled:opacity-40"
                  title="Copy output to clipboard"
                  disabled={!store.outputSource}
                >
                  Copy
                </button>
                {/* The converted program as a file: it was copy-out alone. */}
                <button
                  onClick={downloadConverted}
                  className="text-xs text-text-muted hover:text-text-primary px-1 transition-colors disabled:opacity-40"
                  title="Save the output as a file"
                  disabled={!store.outputSource}
                >
                  Download
                </button>
              </div>
            </div>
            <textarea
              value={store.outputSource}
              readOnly
              placeholder="Converted output will appear here..."
              aria-label="Converted output"
              spellCheck={false}
              className="flex-1 min-h-0 resize-none bg-retro-dark text-text-primary font-mono text-sm p-3 outline-none placeholder:text-text-muted"
              style={{ tabSize: 8 }}
            />
          </div>
        </div>

        {/* Why nothing was converted, or what was left unconverted: read here, where each was a tooltip on a count. */}
        {store.error && (
          <p role="alert" className="shrink-0 px-3 py-1.5 text-xs text-status-error bg-retro-navy/50 border-t border-retro-grid/50">
            {store.error}
          </p>
        )}
        {!store.error && store.errors.length > 0 && (
          <ul aria-label="Conversion warnings" className="shrink-0 max-h-24 overflow-y-auto px-3 py-1.5 text-xs text-status-warn bg-retro-navy/50 border-t border-retro-grid/50">
            {store.errors.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        )}

        <EditorStatusBar
          layout="spread"
          leftSlot={
            <div className="flex items-center gap-4 text-xs">
              {store.autoDetectedVariant && (
                <span className="text-text-muted">
                  Detected: <span className="text-status-info">{store.autoDetectedVariant}</span>{" "}
                  <span className="text-text-muted">
                    ({Math.round(store.autoDetectConfidence * 100)}%)
                  </span>
                </span>
              )}
              {store.nodeCount > 0 && (
                <span className="text-text-muted">{store.nodeCount} nodes</span>
              )}
            </div>
          }
          rightSlot={
            <div className="text-xs">
              {store.error ? (
                <span className="text-status-error">Not converted</span>
              ) : store.errors.length > 0 ? (
                <span className="text-status-warn">{formatCount(store.errors.length, "warning")}</span>
              ) : store.outputSource ? (
                <span className="text-status-ok">Converted successfully</span>
              ) : null}
            </div>
          }
        />
      </div>
      {/* Copy reports through the IDE's toasts, which only a page that mounts this draws. */}
      <ToastContainer />
    </ToolLayout>
  );
}
