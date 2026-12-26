/**
 * The last step's preview of the file: built when the step opens and again
 * when what goes into the file changes.
 *
 * @module tools/character-editor/views/rom-export/useExportFilePreview
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { errorMessage } from "@/core/lib/errors";
import type { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { isZippedSplit } from "@/tools/character-editor/lib/export/buildRomExport";
import { addressMap, buildRomExportPreview, type AddressMapRow } from "@/tools/character-editor/lib/export/romExportPreview";
import type { PreviewData } from "@/tools/character-editor/lib/export/wizardTypes";

export interface ExportFilePreview {
  /** The file as the step shows it; null while it is built, when it could not be, and for a format with no preview. */
  preview: PreviewData | null;
  /** True until the file these options build has been built, or has failed to be. */
  building: boolean;
  /** Why the file could not be built, as Download would say. */
  error: string | null;
  /** Where each ROM lies in a binary; null where there is no one binary. */
  addresses: AddressMapRow[] | null;
}

export function useExportFilePreview(wizard: Pick<UseExportWizardReturn, "roms" | "loadedCharacterSets" | "formatOptions" | "filename">): ExportFilePreview {
  const { roms, loadedCharacterSets, formatOptions } = wizard;
  // The name is in the file only where it names the files of a zip of sections.
  // Elsewhere a keystroke in the filename box must not build the export again.
  const filename = isZippedSplit(formatOptions) ? wizard.filename || "export" : "export";

  /** What the file is built from: a new one of these is a new file. */
  const inputs = useMemo(() => ({ roms, loadedCharacterSets, formatOptions, filename }), [roms, loadedCharacterSets, formatOptions, filename]);
  const [built, setBuilt] = useState<{ from: object; preview: PreviewData | null; error: string | null } | null>(null);

  useEffect(() => {
    if (inputs.roms.length === 0) return;
    let superseded = false;
    buildRomExportPreview(inputs.roms, inputs.loadedCharacterSets, inputs.formatOptions, inputs.filename).then(
      (preview) => {
        if (!superseded) setBuilt({ from: inputs, preview, error: null });
      },
      (error: unknown) => {
        if (!superseded) setBuilt({ from: inputs, preview: null, error: errorMessage(error, "The file could not be built") });
      },
    );
    return () => {
      superseded = true;
    };
  }, [inputs]);

  const addresses = useMemo(() => addressMap(roms, loadedCharacterSets, formatOptions), [roms, loadedCharacterSets, formatOptions]);
  const current = built?.from === inputs ? built : null;
  return { preview: current?.preview ?? null, building: roms.length > 0 && current === null, error: current?.error ?? null, addresses };
}
