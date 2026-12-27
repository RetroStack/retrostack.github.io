/**
 * The IDE's file tools: programs saved by name, projects, share links and
 * the files it exports.
 *
 * @module tools/ide/views/useIdeFileAgentTools
 */

import { quoteName } from "@/core/agent/lib/confirmText";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, readFileArgument, textOutput, asFile } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { VfsError } from "@/core/vfs/lib/errors";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { newFileTarget } from "@/core/vfs/lib/newFileTarget";
import { IDE_FILE_SPECS } from "@/tools/ide/lib/agent/ide/specs";
import { saveOverFileQuestion } from "@/tools/ide/lib/confirm-questions";
import { IDE_ASSEMBLY_TYPE_ID } from "@/tools/ide/lib/storage/keys";
import { logCsv } from "@/tools/ide/lib/debugger-views";
import { deleteSavedSource, listSavedSources, loadBasicSource, loadNamedSource, loadSource } from "@/tools/ide/lib/persistence";
import { builtBinaryFile, noBinaryToDownload, openSavedProgram, openShare, programFileName, programText, saveProgramAs, shareLink } from "@/tools/ide/lib/programs";
import { exportProjectAsZip } from "@/tools/ide/lib/project-export";
import { activeProjectWithEdits, deleteProject, deleteProjectFile, openProjectFile, selectProject, startProject } from "@/tools/ide/lib/project-files";
import { importProjectArchive, projectArchiveName } from "@/tools/ide/lib/project-transfer";
import { captureScreen, NO_SCREEN_TO_CAPTURE } from "@/tools/ide/lib/screenshot";
import { PANEL_IDS } from "@/tools/ide/lib/default-layout";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { DAMAGED_SHARE_LINK, readShareHash } from "@/tools/ide/lib/url-share";
import { URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore, type EditorMode } from "@/tools/ide/store/editor-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { machineLoaded, type IdeAgentState } from "@/tools/ide/views/ideAgentState";
import { PROGRAM_FORMATS } from "@/tools/ide/lib/program-formats";
import { useLatest } from "@/core/hooks/useLatest";

export function useIdeFileAgentTools(state: IdeAgentState): void {
  const hydrated = useEditorStore((s) => s.hydrated);
  const latest = useLatest(state);

  const disposable = (mode: EditorMode = "assembly") => latest.current.programs.disposable(mode, latest.current.machineConfig);

  /**
   * Edits the autosave may not have written yet. Opening another program
   * writes them first, and carries on when that write fails, so these are what
   * opening over them could lose.
   */
  const unsavedWork = () => {
    const editor = useEditorStore.getState();
    return (editor.dirty && !disposable("assembly")) || (editor.basicDirty && !disposable("basic"));
  };

  /** What an address holds after its #: a share link's program, a link that will not decode, or neither. */
  const sharedProgram = (url: string) => readShareHash(url.includes("#") ? url.slice(url.indexOf("#")) : "");

  const findProject = (name: string) => {
    const named = useProjectStore.getState().projects.filter((p) => p.name === name);
    if (named.length === 0) throw new AgentToolError("not-found", `There is no project ${quoteName(name)}; ide_get_reference with kind saved lists them.`);
    // The Projects panel lets two projects share a name; a call naming one cannot say which.
    if (named.length > 1) throw new AgentToolError("conflict", `${named.length} projects are called ${quoteName(name)}, so the agent cannot tell which is meant.`);
    return named[0]!;
  };

  useAgentTools(
    IDE_FILE_SPECS,
    {
      ide_export_file: async ({ kind, format, download, offset, limit }) => {
        const editor = useEditorStore.getState();
        switch (kind) {
          case "source":
            return textOutput(programText(editor.editorMode), { name: programFileName(), download, offset, limit });
          case "binary": {
            // As the page's download builds it: the machine's own kind of file unless another is asked for.
            const file = builtBinaryFile(format);
            if (!file) throw new AgentToolError("conflict", editor.editorMode === "basic" ? noBinaryToDownload() : "There is no assembled binary; run ide_build first.");
            // The two text formats are read as they are; the others are bytes.
            if (PROGRAM_FORMATS[file.format].text) return { format: file.format, ...(await textOutput(new TextDecoder().decode(file.bytes), { name: file.name, download, offset, limit })) };
            return { format: file.format, ...(await fileOutput(file.bytes, { name: file.name, download })) };
          }
          case "listing": {
            const listing = editor.assemblyResult?.listing;
            if (!listing) throw new AgentToolError("conflict", "There is no listing; assemble first.");
            return textOutput(listing, { name: "listing.lst", download, offset, limit });
          }
          case "project": {
            const project = activeProjectWithEdits();
            if (!project) throw new AgentToolError("conflict", "No project is selected; ide_manage_project with op select picks one.");
            const zip = new Uint8Array(await exportProjectAsZip(project).arrayBuffer());
            return fileOutput(zip, { name: projectArchiveName(project), type: "application/zip", download });
          }
          case "log_csv":
            return textOutput(logCsv(useDebuggerStore.getState().executionLog), { name: `execution-log-${Date.now()}.csv`, type: "text/csv", download, offset, limit });
          case "cassette_recording": {
            const cassette = useCassetteStore.getState();
            if (!cassette.recordedData) throw new AgentToolError("conflict", "There is no recording; record and stop the cassette first.");
            const out = await fileOutput(cassette.recordedData, { name: "recording.cas", download });
            // Saving it hands the recording over, as the deck's download button does.
            if (download) cassette.setRecordedData(null);
            return out;
          }
          case "screenshot": {
            const blob = await captureScreen();
            if (!blob) {
              // With the panel open and still no screen, the machine has none: its display is read, not pictured.
              const panelOpen = useLayoutStore.getState().getVisiblePanelIds().includes(PANEL_IDS.EMULATOR_DISPLAY);
              throw new AgentToolError(
                "conflict",
                panelOpen ? `${NO_SCREEN_TO_CAPTURE} ide_read_output with device screen reads it.` : "The emulator's display is not on screen; open the Emulator panel with ide_set_view.",
              );
            }
            return fileOutput(new Uint8Array(await blob.arrayBuffer()), { name: `screenshot-${Date.now()}.png`, type: "image/png", download });
          }
          case "share_link": {
            const { url, status, tooBig } = shareLink();
            return {
              url,
              mode: editor.editorMode,
              characters: url.length,
              status,
              tooBig,
              // What the page says of the link's length, and for one too large the way to send the program.
              ...(tooBig ? { note: URL_LENGTH_MESSAGES.error, advice: "ide_export_file with kind source gives the program as a file to send." } : {}),
              ...(!tooBig && status === "warning" ? { note: URL_LENGTH_MESSAGES.warning } : {}),
            };
          }
        }
      },

      ide_manage_source: {
        run: async ({ op, name }, ctx) => {
          const editor = useEditorStore.getState();
          if (op === "save") {
            const result = saveProgramAs(name);
            reportStorageFailure(result, `"${name}"`);
            if (!result.ok) throw new AgentToolError("failed", `${quoteName(name)} could not be saved.`);
            return { saved: name, mode: editor.editorMode };
          }
          const data = loadNamedSource(name);
          if (!data) throw new AgentToolError("not-found", `No program is saved as ${quoteName(name)}; ide_get_reference with kind saved lists them.`);
          if (op === "delete") {
            const result = deleteSavedSource(name);
            if (!result.ok) throw new AgentToolError("failed", `${quoteName(name)} could not be deleted.`);
            return { deleted: name };
          }
          if (ctx.commit(() => openSavedProgram(name)) !== "opened") {
            throw new AgentToolError("conflict", `${quoteName(name)} was saved for a machine this build does not have.`);
          }
          await machineLoaded(ctx, () => latest.current.machineConfig);
          return { opened: name, machine: data.machineId, mode: data.mode ?? "assembly" };
        },
        needsConfirm: ({ op, name }) => (op === "open" ? unsavedWork() : listSavedSources().includes(name)),
      },

      ide_save_file: {
        // Asked about whenever it writes over a file: Files has no undo and keeps no earlier version,
        // and no file is the agent's own to write over unasked. Nor is it reckoned whether the file
        // already holds the program: it was read with its lines' ends made the editor's. A new file
        // writes over nothing.
        needsConfirm: ({ path }) => {
          const { node } = latest.current.sourceFile;
          const editor = useEditorStore.getState();
          // A call that will be refused is not put to the user.
          const refused = editor.editorMode === "basic" || editor.projectFile !== null || node === null || node.locked || node.readOnly;
          return path === undefined && !refused;
        },
        confirmation: () => {
          const { node } = latest.current.sourceFile;
          return node ? saveOverFileQuestion(node.path) : undefined;
        },
        run: async ({ path }) => {
          const editor = useEditorStore.getState();
          if (editor.editorMode === "basic") {
            throw new AgentToolError("conflict", "The editor shows the BASIC program, and Files keeps assembly sources; ide_export_file with kind source gives the BASIC program as a file.");
          }
          if (editor.projectFile) throw new AgentToolError("conflict", "The editor holds a file of a project, which is saved in its project as it is edited.");
          const file = latest.current.sourceFile;
          if (path === undefined) {
            // Save: to the file the program belongs to, where there is one to write.
            const { node } = file;
            if (!node) throw new AgentToolError("conflict", "The assembly program has no file in Files yet; give a path to save it under, as Save As does.");
            if (node.locked || node.readOnly) throw new VfsError("LOCKED", `"${node.path}" is locked.`, node.path);
            const written = await file.save(null);
            if (!written) throw new AgentToolError("failed", "The file could not be saved.");
            return { path: written.path, name: written.name };
          }
          // Save As: a new file, and never over another. The path is checked as the dialog checks a name and a folder.
          const written = await file.save(newFileTarget(await getFileSystem(), path, IDE_ASSEMBLY_TYPE_ID));
          if (!written) throw new AgentToolError("failed", "The file could not be saved.");
          return { path: written.path, name: written.name };
        },
      },

      ide_manage_project: {
        run: ({ op, project: name, file }, ctx) => {
          const projects = useProjectStore.getState();
          /**
           * A project's file opens on the project's machine. Where that moved
           * the editor, the answer waits until the machine is loaded.
           */
          const onItsMachine = <T extends object>(from: string, answer: () => T) => {
            const told = () => ({ ...answer(), machine: useEditorStore.getState().machineId });
            if (useEditorStore.getState().machineId === from) return told();
            return machineLoaded(ctx, () => latest.current.machineConfig).then(told);
          };
          const from = useEditorStore.getState().machineId;
          if (op === "create") {
            if (projects.projects.some((p) => p.name === name)) throw new AgentToolError("conflict", `A project is already called ${quoteName(name)}.`);
            startProject(name);
            return { created: name };
          }
          const project = findProject(name);
          if (op === "select") {
            selectProject(project.id);
            return onItsMachine(from, () => ({ selected: name, files: project.files.map((f) => f.name), opened: useProjectStore.getState().activeFileName }));
          }
          if (op === "delete") {
            deleteProject(project.id);
            return { deleted: name };
          }
          if (!file) throw new AgentToolError("invalid-input", `${op} needs file.`);
          const existing = project.files.find((f) => f.name === file);
          if (op === "add_file") {
            if (existing) throw new AgentToolError("conflict", `${quoteName(name)} already has ${quoteName(file)}.`);
            projects.addFile(project.id, file);
            return { added: file };
          }
          if (!existing) throw new AgentToolError("not-found", `${quoteName(name)} has no file ${quoteName(file)}.`);
          if (op === "delete_file") {
            if (file === project.mainFile) throw new AgentToolError("conflict", `${quoteName(file)} is the project's main file and cannot be deleted.`);
            deleteProjectFile(project.id, file);
            return { deleted: file };
          }
          // As the Projects panel does: the file's project becomes the one listed.
          openProjectFile(project.id, file);
          return onItsMachine(from, () => ({ opened: file, lines: existing.content.split("\n").length }));
        },
        needsConfirm: ({ op }) => {
          if (op === "delete" || op === "delete_file") return true;
          // Everything that puts a file in the editor asks alike: selecting or
          // creating a project opens its main file, as open_file opens one by name.
          if (op === "open_file" || op === "select" || op === "create") return unsavedWork();
          return false;
        },
      },

      ide_import_project: async ({ file }) => {
        const { name, bytes } = await readFileArgument(file);
        const before = new Set(useProjectStore.getState().projects.map((p) => p.id));
        if (!(await importProjectArchive(asFile({ name, bytes }, "application/zip")))) {
          throw new AgentToolError("invalid-input", `${quoteName(name)} is not a project archive.`);
        }
        const added = useProjectStore.getState().projects.find((p) => !before.has(p.id));
        return { imported: added?.name ?? name, files: added?.files.map((f) => f.name) ?? [] };
      },

      ide_open_share_link: {
        run: async ({ url }, ctx) => {
          const reading = sharedProgram(url);
          if (reading.kind === "none") throw new AgentToolError("invalid-input", "That is not a share link: it needs #share= followed by the program.");
          // A link that was one and did not arrive whole: said as the page says it.
          if (reading.kind === "damaged") throw new AgentToolError("invalid-input", `${DAMAGED_SHARE_LINK} What follows #share= does not decode to a program.`);
          const { data } = reading;
          if (!ctx.commit(() => openShare(data))) {
            throw new AgentToolError("conflict", `The link names a machine this build does not have (${quoteName(data.machineId)}).`);
          }
          // A link to a BASIC program opens in the BASIC buffer, an assembly one in the other.
          const mode: EditorMode = data.mode === "basic" ? "basic" : "assembly";
          const text = mode === "basic" ? (data.basicSource ?? "") : data.source;
          latest.current.programs.wrote(mode, text);
          await machineLoaded(ctx, () => latest.current.machineConfig);
          return { machine: data.machineId, mode, lines: text.split("\n").length };
        },
        // Asked about the program the link replaces, which is the BASIC one for
        // a BASIC link: the one in the editor, and for a link to another
        // machine the one stored for that machine, which the first edit replaces.
        needsConfirm: ({ url }) => {
          const reading = sharedProgram(url);
          if (reading.kind !== "share") return false;
          const { data } = reading;
          const mode: EditorMode = data.mode === "basic" ? "basic" : "assembly";
          const storedThere =
            data.machineId === useEditorStore.getState().machineId
              ? null
              : mode === "basic" ? loadBasicSource(data.machineId) : loadSource(data.machineId);
          return !disposable(mode) || (storedThere ?? "").trim() !== "" || unsavedWork();
        },
      },
    },
    { ready: hydrated && state.machineConfig !== null },
  );
}
