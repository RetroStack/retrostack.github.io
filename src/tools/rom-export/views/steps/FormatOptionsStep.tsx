"use client";

import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { BinaryOptionsPanel } from "../components/BinaryOptionsPanel";
import { SourceCodeOptionsPanel } from "../components/SourceCodeOptionsPanel";
import { PngOptionsPanel } from "../components/PngOptionsPanel";
import { ReferenceSheetOptionsPanel } from "../components/ReferenceSheetOptionsPanel";
import { JsonOptionsPanel } from "../components/JsonOptionsPanel";

interface FormatOptionsStepProps {
  wizard: UseExportWizardReturn;
}

/**
 * Step 3: Format-specific options
 */
export function FormatOptionsStep({ wizard }: FormatOptionsStepProps) {
  const { exportFormat } = wizard;

  return (
    <div className="space-y-6">
      {exportFormat === "binary" && <BinaryOptionsPanel wizard={wizard} />}
      {exportFormat === "source-code" && <SourceCodeOptionsPanel wizard={wizard} />}
      {exportFormat === "png" && <PngOptionsPanel wizard={wizard} />}
      {exportFormat === "reference-sheet" && <ReferenceSheetOptionsPanel wizard={wizard} />}
      {exportFormat === "json" && <JsonOptionsPanel wizard={wizard} />}
    </div>
  );
}
