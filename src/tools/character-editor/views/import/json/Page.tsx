"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { Button } from "@/core/components/Button";
import { FileDropZone } from "@/core/components/FileDropZone";
import { ErrorIcon } from "@/core/components/icons/StatusIcons";
import { UploadIcon } from "@/core/components/icons/FileIcons";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { useToast } from "@/core/components/toast/useToast";
import { useLatest } from "@/core/hooks/useLatest";
import { errorMessage } from "@/core/lib/errors";
import { formatCount } from "@/core/lib/utils/formatting";
import { PageLayout } from "@/layout/PageLayout";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { IMPORT_JSON_SPECS } from "@/tools/character-editor/lib/agent/import/specs";
import { importJson, latestDeps } from "@/tools/character-editor/lib/agent/imports";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { readJsonExportFile, type JsonImportResult } from "@/tools/character-editor/lib/import/jsonImport";
import { CHARACTER_EDITOR_PATH, importedSetsMessage, saveImportedSets } from "@/tools/character-editor/lib/library/setActions";

/**
 * The JSON importer: a file Export All saved, or the export wizard's JSON,
 * restored as new sets of the library.
 *
 * It is not a wizard: a file holds any number of sets, each with its own name
 * and size, so there is nothing to configure and no one set to describe.
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const library = useCharacterLibrary();

  const [read, setRead] = useState<JsonImportResult | null>(null);
  /** The places, in the file, of the sets that will be imported. */
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const deps = useLatest({ save: library.save, nameExists: library.nameExists, push: router.push });
  useAgentTools(IMPORT_JSON_SPECS, {
    charrom_import_json: (input) => importJson(input, latestDeps(deps)),
    charrom_go_to: charromGoToBinding(router.push),
  });

  const handleFiles = useCallback(async (files: FileList) => {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    try {
      const result = await readJsonExportFile(file);
      setRead(result);
      setChosen(new Set(result.sets.map((set) => set.position)));
      setProblem(null);
    } catch (error) {
      setRead(null);
      setProblem(errorMessage(error, "The file could not be read"));
    } finally {
      setBusy(false);
    }
  }, []);

  const handleImport = async () => {
    if (!read) return;
    setBusy(true);
    try {
      const { saved, failed } = await saveImportedSets(library, read.sets.filter((set) => chosen.has(set.position)));
      if (saved.length > 0) toast.success(importedSetsMessage(saved.length));
      if (failed.length === 0) {
        router.push(CHARACTER_EDITOR_PATH);
        return;
      }
      // What was saved is in the library: only what was not is offered again.
      const left = new Set(failed.map((set) => set.position));
      setRead({ sets: read.sets.filter((set) => left.has(set.position)), skipped: read.skipped });
      setChosen(left);
      setProblem(failed.map((set) => `${set.name} could not be saved: ${set.reason}`).join(" "));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (position: number, on: boolean) =>
    setChosen((before) => {
      const next = new Set(before);
      if (on) next.add(position);
      else next.delete(position);
      return next;
    });

  return (
    <PageLayout
      title="Import JSON Export"
      titleColor="amber"
      description="Restore character sets from a file Export All saved, or from the export wizard's JSON"
      backUrl={`${CHARACTER_EDITOR_PATH}/import`}
      backText="Back to Import"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        {problem && (
          <div role="alert" className="flex items-center gap-2 text-sm text-red-400">
            <ErrorIcon strokeWidth={2} className="w-4 h-4 shrink-0" />
            <span>{problem}</span>
          </div>
        )}

        {!read ? (
          <FileDropZone
            onFiles={handleFiles}
            accept=".json,application/json"
            disabled={busy}
            ariaLabel="Drop a JSON export or click to browse"
            className={(isDragging) =>
              `card-retro p-10 text-center border-2 border-dashed transition-colors ${isDragging ? "border-retro-cyan bg-retro-cyan/5" : "border-retro-grid/50 hover:border-retro-cyan/60"}`
            }
          >
            <UploadIcon className="w-10 h-10 mx-auto mb-3 text-gray-400" />
            <p className="text-sm text-gray-200">Drop a JSON export here, or click to browse</p>
            <p className="text-xs text-gray-400 mt-1">Every set in it is saved as a new set. Nothing in the library is replaced.</p>
          </FileDropZone>
        ) : (
          <div className="card-retro p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-gray-300">{formatCount(read.sets.length, "character set")} in this file</h2>
              <div className="flex items-center gap-3 text-xs">
                <button type="button" onClick={() => setChosen(new Set(read.sets.map((set) => set.position)))} className="text-retro-cyan hover:text-retro-pink">
                  Select All
                </button>
                <button type="button" onClick={() => setChosen(new Set())} className="text-retro-cyan hover:text-retro-pink">
                  Clear Selection
                </button>
              </div>
            </div>

            <ul aria-label="Character sets in this file" className="space-y-1 max-h-[50vh] overflow-y-auto">
              {read.sets.map((set) => (
                <li key={set.position} className="flex items-center gap-3 p-2 rounded bg-retro-dark/50">
                  <ToggleSwitch checked={chosen.has(set.position)} onChange={(on) => toggle(set.position, on)} aria-label={`Import ${set.name}`} disabled={busy} />
                  <span className="text-sm text-gray-200 truncate flex-1">{set.name}</span>
                  <span className="text-xs text-gray-400 shrink-0">
                    {set.config.width}x{set.config.height}, {formatCount(set.characterCount, "character")}
                  </span>
                </li>
              ))}
            </ul>

            {read.skipped.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-retro-amber-text mb-1">Not imported</h3>
                <ul aria-label="Not imported" className="space-y-0.5 text-xs text-gray-400">
                  {read.skipped.map((set) => (
                    <li key={set.position}>
                      {set.name}: {set.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-retro-grid/30">
              <Button
                variant="ghost"
                onClick={() => {
                  setRead(null);
                  setProblem(null);
                }}
                disabled={busy}
              >
                Choose Another File
              </Button>
              <Button variant="cyan" onClick={handleImport} disabled={busy || chosen.size === 0}>
                Import {chosen.size} {chosen.size === 1 ? "Set" : "Sets"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
