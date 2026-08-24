"use client";

import Link from "next/link";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import DropZone from "./components/DropZone";
import InputFileInfo from "./components/InputFileInfo";
import DirectConversion from "./components/DirectConversion";
import CrossEncodingPanel from "./components/CrossEncodingPanel";
import FormatReference from "./components/FormatReference";

export function Page() {
  const inputFileName = useTapeConverterStore((s) => s.inputFileName);
  const formatId = useTapeConverterStore((s) => s.formatId);
  const parseError = useTapeConverterStore((s) => s.parseError);
  const decodedBytes = useTapeConverterStore((s) => s.decodedBytes);

  return (
    <div className="force-dark min-h-screen" style={{ background: "#0a0a1a", color: "#e0e0e0" }}>
      {/* Header */}
      <header
        className="flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: "#2a2a4a" }}
      >
        <div>
          <h1 className="text-xl font-bold tracking-tight">Tape Format Converter</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Convert between retro computer cassette tape formats
          </p>
        </div>
        <Link
          href="/tools/ide/"
          className="text-sm px-3 py-1.5 rounded border hover:bg-white/10 transition-colors"
          style={{ borderColor: "#3a3a5a", color: "#999" }}
        >
          &larr; Back to IDE
        </Link>
      </header>

      {/* Main content */}
      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Drop zone */}
        <DropZone />

        {/* Parse error */}
        {parseError && (
          <div
            className="rounded-lg px-4 py-3 text-sm border"
            style={{ background: "#2a1020", borderColor: "#5a2040", color: "#ff6b6b" }}
          >
            {parseError}
          </div>
        )}

        {/* Input file info (shown after successful parse) */}
        {inputFileName && formatId && <InputFileInfo />}

        {/* Direct conversion (Tier 1) */}
        {inputFileName && formatId && <DirectConversion />}

        {/* Cross-system re-encoding (Tier 2) */}
        {inputFileName && formatId && <CrossEncodingPanel />}

        {/* Format reference */}
        <FormatReference />
      </main>
    </div>
  );
}
