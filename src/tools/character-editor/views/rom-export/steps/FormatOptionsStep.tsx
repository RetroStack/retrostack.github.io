"use client";

import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { BinaryOptionsPanel } from "@/tools/character-editor/views/rom-export/components/BinaryOptionsPanel";
import { SourceCodeOptionsPanel } from "@/tools/character-editor/views/rom-export/components/SourceCodeOptionsPanel";
import { PngOptionsPanel } from "@/tools/character-editor/views/rom-export/components/PngOptionsPanel";
import { ReferenceSheetOptionsPanel } from "@/tools/character-editor/views/rom-export/components/ReferenceSheetOptionsPanel";
import { JsonOptionsPanel } from "@/tools/character-editor/views/rom-export/components/JsonOptionsPanel";
import { PsfOptionsPanel } from "@/tools/character-editor/views/rom-export/components/PsfOptionsPanel";
import { BdfOptionsPanel } from "@/tools/character-editor/views/rom-export/components/BdfOptionsPanel";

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
      {exportFormat === "psf" && <PsfOptionsPanel wizard={wizard} />}
      {exportFormat === "bdf" && <BdfOptionsPanel wizard={wizard} />}
    </div>
  );
}
