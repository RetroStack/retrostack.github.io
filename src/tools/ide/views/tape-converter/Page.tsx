"use client";

import { PageLayout } from "@/layout/PageLayout";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import DropZone from "./components/DropZone";
import InputFileInfo from "./components/InputFileInfo";
import DirectConversion from "./components/DirectConversion";
import CrossEncodingPanel from "./components/CrossEncodingPanel";
import FormatReference from "./components/FormatReference";
import ToastContainer from "@/tools/ide/components/ui/ToastContainer";
import { useTapeConverterAgentTools } from "@/tools/ide/views/tape-converter/useTapeConverterAgentTools";

export function Page() {
  const inputFileName = useTapeConverterStore((s) => s.inputFileName);
  const formatId = useTapeConverterStore((s) => s.formatId);
  const parseError = useTapeConverterStore((s) => s.parseError);
  const decodedBytes = useTapeConverterStore((s) => s.decodedBytes);
  useTapeConverterAgentTools();

  return (
    <PageLayout
      title="Tape Format Converter"
      titleColor="cyan"
      description="Convert between retro computer cassette tape formats"
      backUrl="/tools"
      backText="Back to Tools"
    >
      <div className="space-y-6">
        {/* Drop zone */}
        <DropZone />

        {/* Parse error */}
        {parseError && (
          <div className="rounded-lg px-4 py-3 text-sm border bg-status-error/15 border-status-error/40 text-status-error">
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
      </div>
      {/* Copy reports through the IDE's toasts, which only a page that mounts this draws. */}
      <ToastContainer />
    </PageLayout>
  );
}
