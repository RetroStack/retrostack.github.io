/**
 * The KiCad import page's agent tools.
 *
 * An import takes what the page's file and folder pickers take: one .zip or
 * .kicad.json, or a folder's files with their paths. The page then runs as
 * it does for the pickers: it reads, asks which project when there are
 * several, imports and saves. The call waits for that to finish. Aborting
 * the call cancels the import, as Cancel does.
 *
 * @module tools/schematics/views/import/useImportAgentTools
 */

import { useLayoutEffect, useRef, type RefObject } from "react";
import { useAgentTools, type AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import { assertFileInputTexts, readFileArgument } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { basenameOf } from "@/core/vfs/lib/path";
import { kicadGoToBinding } from "@/tools/schematics/lib/agent/navigation";
import { IMPORT_SPECS } from "@/tools/schematics/lib/agent/specs";
import type { ProjectCandidate } from "@/tools/schematics/lib/import/readProjectFiles";
import { reportLines } from "@/tools/schematics/lib/import/reportSummary";
import { importedProjectHref } from "@/tools/schematics/lib/library/projectItems";
import { PROJECTS_FOLDER } from "@/tools/schematics/lib/storage/projectFiles";
import type { ImportState } from "@/tools/schematics/views/import/useProjectImport";

export interface KicadImportAgentState {
  state: ImportState;
  ready: boolean;
  /** Why this browser's files could not be opened. */
  storageError: string | null;
  importFiles(files: readonly File[]): Promise<void>;
  importCandidate(candidate: ProjectCandidate): Promise<void>;
  cancel(): void;
  push(href: string): void;
  /** Set while an agent's import runs, so the page does not leave under the call. */
  agentImporting: RefObject<boolean>;
}

/** A folder's file, as the folder picker hands it over: its path in the folder on the file. */
function folderFile(relativePath: string, text: string): File {
  const file = new File([text], basenameOf(`/${relativePath}`));
  Object.defineProperty(file, "webkitRelativePath", { value: relativePath });
  return file;
}

const settled = (state: ImportState) => state.step !== "reading" && state.step !== "importing";

export function useImportAgentTools(state: KicadImportAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  /** Runs one step of the import as the page does, and waits until the page has settled on its outcome. */
  const run = async (work: () => Promise<void>, ctx: AgentBindingContext) => {
    const cancel = () => latest.current.cancel();
    ctx.signal.addEventListener("abort", cancel);
    latest.current.agentImporting.current = true;
    try {
      await work();
      await ctx.waitFor(() => settled(latest.current.state), { timeoutMs: 110_000, what: "the import to finish" });
    } finally {
      latest.current.agentImporting.current = false;
      ctx.signal.removeEventListener("abort", cancel);
    }
  };

  /** The project at this .kicad_pro path, or the one project of this name. */
  const candidateFor = (candidates: readonly ProjectCandidate[], project: string) => {
    const wanted = project.trim().toLowerCase();
    const atPath = candidates.find((candidate) => candidate.path.toLowerCase() === wanted);
    if (atPath) return atPath;
    const named = candidates.filter((candidate) => candidate.name.toLowerCase() === wanted);
    if (named.length === 1) return named[0];
    const paths = (among: readonly ProjectCandidate[]) => among.map((candidate) => candidate.path).join(", ");
    if (named.length > 1) throw new AgentToolError("invalid-input", `${named.length} projects are named ${project}; give one of their paths: ${paths(named)}.`);
    throw new AgentToolError("not-found", `No project ${project} among ${paths(candidates)}.`);
  };

  /** What the page now says, as the call's result. */
  const outcome = () => {
    const current = latest.current.state;
    switch (current.step) {
      case "imported": {
        const notes = current.result ? reportLines(current.result.report) : [];
        const saved = { name: current.node.name, folder: PROJECTS_FOLDER, notes };
        // A clean import opens the project, as the page does; one with notes stays to show them.
        return notes.length === 0 ? navigateAfterCall(latest.current.push, importedProjectHref(current.node.id), saved) : saved;
      }
      case "linked":
        return { linked: current.projectId, note: "The file links to a project the site hosts, which the library already lists." };
      case "choosing":
        return {
          choose: current.candidates.map(({ name, path }) => ({ name, path })),
          note: `${current.sourceName} holds several projects; call again with project to choose one.`,
        };
      case "failed":
        throw new AgentToolError("failed", current.message);
      default:
        throw new AgentToolError("aborted", "The import was cancelled.");
    }
  };

  useAgentTools(
    IMPORT_SPECS,
    {
      kicad_import_project: async ({ file, files, project }, ctx) => {
        const { ready, storageError } = latest.current;
        if (!ready) throw new AgentToolError("unavailable", `This browser's files could not be opened, so nothing can be imported: ${storageError}`);
        if (file !== undefined && files !== undefined) throw new AgentToolError("invalid-input", "Give file or files, not both.");
        if (file === undefined && files === undefined) {
          // Choosing among the projects of files already read, as the page's list of them does.
          const current = latest.current.state;
          if (current.step !== "choosing" || !project) {
            throw new AgentToolError("invalid-input", "Give file (a .zip or .kicad.json) or files (a folder's), or project to choose among those already read.");
          }
          const candidate = candidateFor(current.candidates, project);
          await run(() => latest.current.importCandidate(candidate), ctx);
          return outcome();
        }
        // A folder's files are a file argument each in all but form, and held to its limit together.
        if (files) assertFileInputTexts(files.map((entry) => entry.text));
        const read = file ? await readFileArgument(file) : null;
        const picked = read ? [new File([new Uint8Array(read.bytes)], read.name)] : files!.map((entry) => folderFile(entry.relativePath, entry.text));
        await run(() => latest.current.importFiles(picked), ctx);
        const current = latest.current.state;
        if (current.step === "choosing" && project) {
          const candidate = candidateFor(current.candidates, project);
          await run(() => latest.current.importCandidate(candidate), ctx);
        }
        return outcome();
      },
      kicad_go_to: (input) => kicadGoToBinding(latest.current.push)(input),
    },
    // A call right after arriving waits for the files to open, and fails only if they cannot.
    { ready: state.ready || state.storageError !== null },
  );
}
