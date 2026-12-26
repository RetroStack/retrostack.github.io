"use client";

import { useState } from "react";
import { useTabList } from "@/core/hooks/useTabList";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { hexWord } from "@/tools/ide/lib/hex";
import { downloadText } from "@/core/lib/downloadFile";
import { useIsMac } from "@/core/hooks/useKeyboardShortcuts";
import { shortcutLabel } from "@/tools/ide/lib/shortcuts";
import { useDropdown } from "@/core/hooks/useDropdown";
import { PROGRAM_FORMATS, PROGRAM_FORMAT_IDS } from "@/tools/ide/lib/program-formats";
import { downloadBuiltBinary } from "@/tools/ide/lib/programs";

/**
 * The built program as a file. The button names the kind the machine's
 * programs are, and its menu offers that and the others: a key alone
 * (Ctrl+Shift+E) gave the bytes and nothing else.
 */
function BinaryDownload({ onMac }: { onMac: boolean }) {
  const { isOpen, close, toggle, ref } = useDropdown<HTMLDivElement>();
  const own = useEditorStore((s) => s.programFormat);
  // The machine's own first.
  const formats = [own, ...PROGRAM_FORMAT_IDS.filter((id) => id !== own)];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        aria-label="Download Binary"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="text-text-muted hover:text-text-secondary text-[10px]"
        title={`Download the built program (${shortcutLabel("downloadBinary", onMac)} for ${PROGRAM_FORMATS[own].label})`}
      >
        .{PROGRAM_FORMATS[own].extension.toUpperCase()} ▾
      </button>
      {isOpen && (
        <div role="menu" aria-label="Download the binary as" className="absolute right-0 top-full mt-1 bg-retro-navy border border-retro-grid/50 rounded shadow-lg z-50 min-w-[220px] py-1">
          {formats.map((id) => (
            <button
              key={id}
              role="menuitem"
              onClick={() => {
                downloadBuiltBinary(id);
                close();
              }}
              title={`${PROGRAM_FORMATS[id].label}: ${PROGRAM_FORMATS[id].description}`}
              className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-xs text-text-primary hover:bg-retro-grid/30"
            >
              <span>
                {PROGRAM_FORMATS[id].label} (.{PROGRAM_FORMATS[id].extension})
              </span>
              {id === own && <span className="text-[10px] text-text-muted">This machine&apos;s own</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProblemsPanel() {
  const onMac = useIsMac();
  const editorMode = useEditorStore((s) => s.editorMode);
  const { errors, assemblyResult } = useEditorStore();
  const basicErrors = useEditorStore((s) => s.basicErrors);
  const basicCompileResult = useEditorStore((s) => s.basicCompileResult);
  const [tab, setTab] = useState<"errors" | "listing">("errors");

  const isBasic = editorMode === "basic";
  const activeErrors = isBasic ? basicErrors : errors;
  const errorCount = activeErrors.filter((e) => e.severity === "error").length;
  const hasListing = !isBasic && assemblyResult?.listing;
  // What is on show: the listing only while there is one.
  const shown = tab === "listing" && hasListing ? "listing" : "errors";
  const { tabListProps, getTabProps, getPanelProps } = useTabList({
    tabs: hasListing ? [{ id: "errors" }, { id: "listing" }] : [{ id: "errors" }],
    activeTab: shown,
    onSelect: (id) => setTab(id as "errors" | "listing"),
  });

  return (
    <div className="h-full flex flex-col bg-retro-navy/50 border-t border-retro-grid/50 overflow-hidden">
      <div className="px-3 py-1 text-xs border-b border-retro-grid/50 flex items-center gap-2 shrink-0">
        {/* Tab buttons */}
        <div {...tabListProps} aria-label="Assembler output" className="flex items-center gap-2">
          <button
            {...getTabProps("errors")}
            onClick={() => setTab("errors")}
            className={`px-1.5 py-0.5 rounded text-[10px] ${shown === "errors" ? "bg-retro-grid/50 text-white" : "text-text-muted hover:text-text-secondary"}`}
          >
            Output
          </button>
          {hasListing && (
            <button
              {...getTabProps("listing")}
              onClick={() => setTab("listing")}
              className={`px-1.5 py-0.5 rounded text-[10px] ${shown === "listing" ? "bg-retro-grid/50 text-white" : "text-text-muted hover:text-text-secondary"}`}
            >
              Listing
            </button>
          )}
        </div>

        <div className="flex-1" />

        {/* The count of errors, where there are any: warnings alone drew a red 0. */}
        {errorCount > 0 && (
          <span className="bg-status-error/15 text-status-error px-1.5 rounded text-[10px]">
            {errorCount}
          </span>
        )}
        {!isBasic && assemblyResult?.success && (
          <span className="bg-status-ok/15 text-status-ok px-1.5 rounded text-[10px]">
            OK ({assemblyResult.binary.length} bytes)
          </span>
        )}
        {isBasic && basicCompileResult?.success && (
          <span className="bg-status-ok/15 text-status-ok px-1.5 rounded text-[10px]">
            OK ({basicCompileResult.binary.length} bytes)
          </span>
        )}

        {/* The built program as a file: the machine's own kind, or another. */}
        {!isBasic && assemblyResult?.success && assemblyResult.binary.length > 0 && <BinaryDownload onMac={onMac} />}

        {/* Download listing */}
        {hasListing && (
          <button
            onClick={() => {
              downloadText(assemblyResult!.listing!, "listing.lst");
            }}
            className="text-text-muted hover:text-text-secondary text-[10px]"
            title="Download listing file"
          >
            .LST
          </button>
        )}
      </div>

      {shown === "listing" ? (
        <pre {...getPanelProps("listing")} className="flex-1 overflow-auto px-3 py-1 text-[10px] font-mono text-text-muted whitespace-pre leading-4">
          {assemblyResult!.listing}
        </pre>
      ) : (
        <div {...getPanelProps("errors")} className="flex-1 overflow-y-auto px-3 py-1">
          {activeErrors.map((err, i) => (
            <div key={i} className="flex items-start gap-2 text-xs py-0.5">
              <span className={err.severity === "error" ? "text-status-error" : "text-status-warn"}>
                {err.severity === "error" ? "E" : "W"}
              </span>
              {/* Line 0 is a message about the build as a whole: it has no line to give. */}
              {err.line > 0 && <span className="text-text-muted">Ln {err.line}</span>}
              <span className="text-text-secondary">{err.message}</span>
            </div>
          ))}
          {activeErrors.length === 0 && !isBasic && assemblyResult?.success && (
            <div className="text-xs text-status-ok py-0.5">
              Assembly successful: {assemblyResult.binary.length} bytes at 0x{hexWord(assemblyResult.origin)}
              {assemblyResult.symbols.size > 0 && `, ${assemblyResult.symbols.size} symbols`}
            </div>
          )}
          {activeErrors.length === 0 && isBasic && basicCompileResult?.success && (
            <div className="text-xs text-status-ok py-0.5">
              BASIC compiled: {basicCompileResult.binary.length} bytes at 0x{hexWord(basicCompileResult.loadAddress)}
            </div>
          )}
          {activeErrors.length === 0 && !isBasic && !assemblyResult && (
            <div className="text-xs text-text-muted italic py-0.5">
              {`Press ${shortcutLabel("assemble", onMac)} to assemble`}
            </div>
          )}
          {activeErrors.length === 0 && isBasic && !basicCompileResult && (
            <div className="text-xs text-text-muted italic py-0.5">
              {`Press ${shortcutLabel("assemble", onMac)} to compile BASIC`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
