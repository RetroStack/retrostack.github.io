"use client";

import { useState } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { hexWord } from "@/tools/ide/lib/hex";
import { triggerDownload } from "@/tools/ide/lib/persistence";

export default function ProblemsPanel() {
  const editorMode = useEditorStore((s) => s.editorMode);
  const { errors, assemblyResult } = useEditorStore();
  const basicErrors = useEditorStore((s) => s.basicErrors);
  const basicCompileResult = useEditorStore((s) => s.basicCompileResult);
  const [tab, setTab] = useState<"errors" | "listing">("errors");

  const isBasic = editorMode === "basic";
  const activeErrors = isBasic ? basicErrors : errors;
  const hasListing = !isBasic && assemblyResult?.listing;

  return (
    <div className="h-full flex flex-col bg-[#1a1a2e] border-t border-[#2a2a4a] overflow-hidden">
      <div className="px-3 py-1 text-xs border-b border-[#2a2a4a] flex items-center gap-2 shrink-0">
        {/* Tab buttons */}
        <button
          onClick={() => setTab("errors")}
          className={`px-1.5 py-0.5 rounded text-[10px] ${tab === "errors" ? "bg-[#3a3a5a] text-white" : "text-gray-500 hover:text-gray-300"}`}
        >
          Output
        </button>
        {hasListing && (
          <button
            onClick={() => setTab("listing")}
            className={`px-1.5 py-0.5 rounded text-[10px] ${tab === "listing" ? "bg-[#3a3a5a] text-white" : "text-gray-500 hover:text-gray-300"}`}
          >
            Listing
          </button>
        )}

        <div className="flex-1" />

        {activeErrors.length > 0 && (
          <span className="bg-red-900/50 text-red-300 px-1.5 rounded text-[10px]">
            {activeErrors.filter((e) => e.severity === "error").length}
          </span>
        )}
        {!isBasic && assemblyResult?.success && (
          <span className="bg-green-900/50 text-green-300 px-1.5 rounded text-[10px]">
            OK ({assemblyResult.binary.length} bytes)
          </span>
        )}
        {isBasic && basicCompileResult?.success && (
          <span className="bg-green-900/50 text-green-300 px-1.5 rounded text-[10px]">
            OK ({basicCompileResult.binary.length} bytes)
          </span>
        )}

        {/* Download listing */}
        {hasListing && (
          <button
            onClick={() => {
              triggerDownload(new Blob([assemblyResult!.listing!], { type: "text/plain" }), "listing.lst");
            }}
            className="text-gray-500 hover:text-gray-300 text-[10px]"
            title="Download listing file"
          >
            .LST
          </button>
        )}
      </div>

      {tab === "listing" && hasListing ? (
        <pre className="flex-1 overflow-auto px-3 py-1 text-[10px] font-mono text-gray-400 whitespace-pre leading-4">
          {assemblyResult!.listing}
        </pre>
      ) : (
        <div className="flex-1 overflow-y-auto px-3 py-1">
          {activeErrors.map((err, i) => (
            <div key={i} className="flex items-start gap-2 text-xs py-0.5">
              <span className={err.severity === "error" ? "text-red-400" : "text-yellow-400"}>
                {err.severity === "error" ? "E" : "W"}
              </span>
              <span className="text-gray-400">Ln {err.line}</span>
              <span className="text-gray-300">{err.message}</span>
            </div>
          ))}
          {activeErrors.length === 0 && !isBasic && assemblyResult?.success && (
            <div className="text-xs text-green-400 py-0.5">
              Assembly successful: {assemblyResult.binary.length} bytes at 0x{hexWord(assemblyResult.origin)}
              {assemblyResult.symbols.size > 0 && `, ${assemblyResult.symbols.size} symbols`}
            </div>
          )}
          {activeErrors.length === 0 && isBasic && basicCompileResult?.success && (
            <div className="text-xs text-green-400 py-0.5">
              BASIC compiled: {basicCompileResult.binary.length} bytes at 0x{hexWord(basicCompileResult.loadAddress)}
            </div>
          )}
          {activeErrors.length === 0 && !isBasic && !assemblyResult && (
            <div className="text-xs text-gray-500 italic py-0.5">
              Press Ctrl+B to assemble
            </div>
          )}
          {activeErrors.length === 0 && isBasic && !basicCompileResult && (
            <div className="text-xs text-gray-500 italic py-0.5">
              Press Ctrl+B to compile BASIC
            </div>
          )}
        </div>
      )}
    </div>
  );
}
