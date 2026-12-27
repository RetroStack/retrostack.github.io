"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/core/components/Button";
import { UploadIcon } from "@/core/components/icons/FileIcons";
import { useToast } from "@/core/components/toast/useToast";
import { PageLayout } from "@/layout/PageLayout";
import { reportLines } from "@/tools/schematics/lib/import/reportSummary";
import { hostedProjectHref, importedProjectHref as openHref, SCHEMATICS_PATH } from "@/tools/schematics/lib/library/projectItems";
import { PROJECTS_FOLDER } from "@/tools/schematics/lib/storage/projectFiles";
import { useImportAgentTools } from "@/tools/schematics/views/import/useImportAgentTools";
import { storageUnavailableMessage, useProjectImport, type UseProjectImportOptions } from "@/tools/schematics/views/import/useProjectImport";
import { useFileDrop } from "@/core/hooks/useFileDrop";

/**
 * Import a KiCad project into this browser's files: a .zip, a folder, or a .kicad.json saved
 * from the viewer. The project is built as the site's importer builds the hosted ones, saved to
 * /KiCad Projects, and opened; when the import has something to say, that is shown first.
 */
export function Page(options: Omit<UseProjectImportOptions, "onImported"> = {}) {
  const router = useRouter();
  const toast = useToast();
  // An agent's import opens the project after its call returns, never during it.
  const agentImporting = useRef(false);
  const { state, ready, storageError, importFiles, importCandidate, cancel, reset } = useProjectImport({
    ...options,
    // Once per import, as it is saved: a clean one opens straight away, a noted one waits here.
    onImported: (node, result) => {
      toast.success("Project imported");
      if (!agentImporting.current && (!result || reportLines(result.report).length === 0)) router.push(openHref(node.id));
    },
  });
  useImportAgentTools({ state, ready, storageError, importFiles, importCandidate, cancel, push: router.push, agentImporting });
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const [folderDropped, setFolderDropped] = useState(false);
  const lines = state.step === "imported" && state.result ? reportLines(state.result.report) : [];

  const busy = state.step === "reading" || state.step === "importing";
  const { isDragging: dragging, dropHandlers } = useFileDrop({
    // Looked at first: a drop is refused while an import runs, and when it is a folder.
    onDropEvent: (event) => {
      // The buttons are disabled while an import runs; a drop is no way round them.
      if (busy) return false;
      // A dropped folder arrives as one unreadable file; the folder picker reads folders.
      const folder = [...event.dataTransfer.items].some((item) => item.webkitGetAsEntry?.()?.isDirectory);
      setFolderDropped(folder);
      return !folder;
    },
    onFiles: (files) => void importFiles([...files]),
  });
  /** A picker's choice, taken and then emptied: a picker that still holds a file says nothing when the same file is chosen again. */
  const picked = (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])];
    input.value = "";
    void importFiles(files);
  };

  return (
    <PageLayout title="Import KiCad Project" titleColor="amber" description="Bring in a KiCad project from a .zip, a folder, a schematic file, or a .kicad.json downloaded from the viewer" backUrl={SCHEMATICS_PATH} backText="Back to Projects">
      <div className="flex max-w-xl flex-col gap-4">
        <section
          aria-label="Choose a project"
          {...dropHandlers}
          className={`card-retro flex flex-col items-center justify-center border-dashed p-8 text-center transition-colors ${dragging ? "border-retro-cyan bg-retro-cyan/5" : ""}`}
        >
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-retro-cyan/10">
            <UploadIcon className="h-8 w-8 text-retro-cyan" />
          </div>
          <h2 className="mb-2 text-lg font-medium text-text-primary">Drop a .zip, .kicad_sch or .kicad.json here</h2>
          <p className="mb-4 text-sm text-text-secondary">
            A KiCad archive, a repository as GitHub&rsquo;s Download ZIP packs it, or a schematic file by itself, with its .kicad_pcb if it has one. Folders are read with the button.
          </p>
          {/* Several, for a schematic and its board; anything else is still one file. */}
          <input ref={fileInput} type="file" multiple accept=".zip,.json,.kicad_sch,.kicad_pcb,application/zip,application/json" className="hidden" onChange={(event) => picked(event.target)} />
          <input
            ref={(input) => {
              folderInput.current = input;
              // webkitdirectory has no React prop, so it is set on the element.
              input?.setAttribute("webkitdirectory", "");
            }}
            type="file"
            multiple
            className="hidden"
            onChange={(event) => picked(event.target)}
          />
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => fileInput.current?.click()} variant="cyan" disabled={!ready || busy}>
              Choose a file
            </Button>
            <Button onClick={() => folderInput.current?.click()} variant="violet" disabled={!ready || busy}>
              Choose a folder
            </Button>
          </div>
          {folderDropped && <p className="mt-3 text-xs text-retro-amber-text">A dropped folder cannot be read here; use Choose a folder.</p>}
        </section>

        {/* Why the two buttons are disabled. This was told to agents only; a person saw the buttons and no reason. */}
        {storageError && state.step !== "failed" && (
          <p role="alert" className="rounded border border-status-error/40 bg-status-error/10 px-4 py-3 text-sm text-status-error">
            {storageUnavailableMessage(storageError)}
          </p>
        )}

        {state.step === "reading" && (
          <p role="status" className="text-sm text-text-muted">
            Reading {state.name}…
          </p>
        )}

        {state.step === "importing" && (
          <section role="status" className="card-retro flex items-center gap-4 p-4">
            <span className="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-retro-cyan border-t-transparent" aria-hidden="true" />
            <p className="flex-1 text-sm text-text-secondary">Importing {state.name}… A mainboard takes a few seconds.</p>
            <Button onClick={cancel} variant="ghost" size="sm">
              Cancel
            </Button>
          </section>
        )}

        {state.step === "choosing" && (
          <section className="card-retro flex flex-col gap-3 p-4">
            <h2 className="text-sm font-medium text-text-primary">{state.sourceName} holds several KiCad projects. Which one?</h2>
            <ul className="flex flex-col gap-2">
              {state.candidates.map((candidate) => (
                <li key={candidate.path}>
                  <button type="button" onClick={() => void importCandidate(candidate)} className="w-full rounded border border-retro-grid px-3 py-2 text-left text-sm text-text-primary hover:border-retro-cyan hover:bg-retro-cyan/10">
                    {candidate.name}
                    <span className="ml-2 font-mono text-xs text-text-muted">{candidate.path}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {state.step === "imported" && lines.length > 0 && (
          <section className="card-retro flex flex-col gap-3 p-4">
            <h2 className="text-sm font-medium text-text-primary">
              Saved as {state.node.name} in {PROJECTS_FOLDER}. The import noted:
            </h2>
            <ul className="list-inside list-disc text-xs text-retro-amber-text">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="flex gap-3">
              <Button href={openHref(state.node.id)} variant="cyan" size="sm">
                Open the project
              </Button>
              <Button onClick={reset} variant="ghost" size="sm">
                Import another
              </Button>
            </div>
          </section>
        )}

        {state.step === "linked" && (
          <p role="status" className="rounded border border-retro-cyan/40 bg-retro-cyan/10 px-4 py-3 text-sm text-text-secondary">
            This file links to a project the site hosts, which the library already lists.{" "}
            <Link href={hostedProjectHref(state.projectId)} className="text-retro-cyan hover:underline">
              Open it
            </Link>
          </p>
        )}

        {state.step === "failed" && (
          <div role="alert" className="rounded border border-status-error/40 bg-status-error/10 px-4 py-3 text-sm text-status-error">
            <p>{state.message}</p>
            <button type="button" onClick={reset} className="mt-2 text-xs underline">
              Try another
            </button>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
