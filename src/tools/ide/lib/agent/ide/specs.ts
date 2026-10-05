/**
 * The Assembly IDE's agent tools.
 *
 * The program is the document. Each machine keeps its own, autosaved as it is
 * edited, so switching machines loses nothing. What undo cannot bring back is
 * a program replaced wholesale (by a write, an example, a share link or a
 * file opened over unsaved edits), a saved file, project, layout or machine
 * state written over or deleted, a user ROM replaced, and output cleared.
 *
 * The machine runs in a worker. Tools that read it ask the worker and answer
 * with what it said; tools that drive it wait until it has done so.
 *
 * @module tools/ide/lib/agent/ide/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { quoteName } from "@/core/agent/lib/confirmText";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";
import { ALL_PANEL_IDS } from "@/tools/ide/lib/default-layout";
import { getMachineIds } from "@/tools/ide/lib/machine-manifest";

registerAllCpus();

export const IDE_MACHINES = getMachineIds() as [string, ...string[]];
export const IDE_SYNTAXES = [...new Set(getAllCpus().flatMap((cpu) => cpu.syntaxProfiles.map((profile) => profile.variant as string)))] as [
  string,
  ...string[],
];
export const IDE_PANELS = ALL_PANEL_IDS as [string, ...string[]];
export const IDE_CONVERTERS = ["assembly-converter", "disassembler", "tape-converter", "disk-converter"] as const;

const MODES = ["assembly", "basic"] as const;

// --- The program ------------------------------------------------------------

export const ideGetState = defineAgentTool({
  name: "ide_get_state",
  title: "Read the IDE's state",
  description:
    "Read the IDE's state: machine, run state, registers, last build and open file. Start here; it also says what the machine is waiting for, such as missing ROMs.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const ideReadSource = defineAgentTool({
  name: "ide_read_source",
  title: "Read the program",
  description: "Read the program in the editor. mode picks the assembly or the BASIC program; numbered: true prefixes line numbers.",
  inputSchema: s.object({
    mode: s.enumOf(MODES, { description: "Which program; defaults to the editor's mode" }),
    numbered: s.boolean({ description: "Prefix each line with its number, from 1" }),
    ...pageArguments,
  }),
  effect: "read",
  untrustedOutput: true,
});

export const ideWriteSource = defineAgentTool({
  name: "ide_write_source",
  title: "Write the program",
  description:
    "Write the program in the editor, whole or by lines. Without fromLine and toLine it replaces all of it; lines count from 1, and toLine = fromLine - 1 inserts before fromLine. Asks first when it replaces a program the agent did not write.",
  inputSchema: s.object(
    {
      text: s.string({ description: "The new text" }),
      mode: s.enumOf(MODES, { description: "Which program; defaults to the editor's mode" }),
      fromLine: s.integer({ minimum: 1, description: "First line replaced; with toLine" }),
      toLine: s.integer({ minimum: 0, description: "Last line replaced; with fromLine" }),
    },
    { required: ["text"] },
  ),
  effect: "destructive",
  confirm: () => ({ title: "Replace the program?", message: "The program in the editor is replaced. Undo cannot bring it back.", confirmLabel: "Replace" }),
});

export const ideSetOptions = defineAgentTool({
  name: "ide_set_options",
  title: "Set build options",
  description:
    "Set the syntax, load address, assembly or BASIC mode and auto-assemble. Fields left out stay as they are.",
  inputSchema: s.object({
    syntax: s.enumOf(IDE_SYNTAXES, { description: "One of the machine's CPU's syntaxes, as ide_get_state lists them" }),
    loadAddress: s.string({ pattern: "^(0[xX][0-9A-Fa-f]{1,4}|[0-9]{1,5})$", description: "Where the program loads: 0x4000 or 16384" }),
    mode: s.enumOf(MODES, { description: "Edit assembly or BASIC; BASIC only on machines with a BASIC" }),
    autoAssemble: s.boolean({ description: "Assemble a second after each edit" }),
  }),
  effect: "edit",
});

export const ideSwitchMachine = defineAgentTool({
  name: "ide_switch_machine",
  title: "Switch machine",
  description:
    "Switch to another machine and wait until it is loaded. Its own program comes back; the current one is kept for when you return.",
  inputSchema: s.object({ machine: s.enumOf(IDE_MACHINES, { description: "The machine; ide_get_reference lists them" }) }, { required: ["machine"] }),
  effect: "edit",
});

export const ideBuild = defineAgentTool({
  name: "ide_build",
  title: "Assemble",
  description:
    "Assemble or compile the program into the machine; run: true is Build & Run. Returns the errors, the size and where it loaded.",
  inputSchema: s.object({ run: s.boolean({ description: "Reset the machine, load and start it" }) }),
  effect: "edit",
  untrustedOutput: true,
});

export const ideGetBuild = defineAgentTool({
  name: "ide_get_build",
  title: "Read the build",
  description: "Read the last build's errors, listing or symbols. Run ide_build first.",
  inputSchema: s.object({ part: s.enumOf(["errors", "listing", "symbols"], { description: "What to read" }), ...pageArguments }, { required: ["part"] }),
  effect: "read",
  untrustedOutput: true,
});

export const ideExportFile = defineAgentTool({
  name: "ide_export_file",
  title: "Export a file",
  description:
    "Export the program, binary, listing, project, log, tape, screenshot or share link. download: true saves it.",
  inputSchema: s.object(
    {
      kind: s.enumOf(["source", "binary", "listing", "project", "log_csv", "cassette_recording", "screenshot", "share_link"], {
        description: "What to export; share_link is a link that opens this program on this machine",
      }),
      download: downloadArgument,
      ...pageArguments,
    },
    { required: ["kind"] },
  ),
  effect: "export",
  untrustedOutput: true,
});

export const ideGetReference = defineAgentTool({
  name: "ide_get_reference",
  title: "Look up reference",
  description:
    "Look up machines, examples, options, saved programs, states, tutorials or instructions. query filters instructions by mnemonic or description.",
  inputSchema: s.object(
    {
      kind: s.enumOf(["machines", "examples", "configuration", "saved", "states", "tutorials", "instructions"], {
        description: "What to look up: saved is the programs saved by name and the projects; states, the machine-state slots",
      }),
      query: s.string({ description: "For instructions: text to find in a mnemonic or description" }),
    },
    { required: ["kind"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const ideLoadExample = defineAgentTool({
  name: "ide_load_example",
  title: "Load an example",
  description:
    "Load an example or a tutorial step into the editor. ide_get_reference lists both. Asks first over a program the agent did not write.",
  inputSchema: s.object({
    example: s.integer({ minimum: 0, description: "Index of the machine's example for the editor's mode" }),
    tutorial: s.string({ description: "A tutorial's id, with step" }),
    step: s.integer({ minimum: 0, description: "The tutorial step, from 0" }),
  }),
  effect: "destructive",
  confirm: () => ({ title: "Replace the program?", message: "The program in the editor is replaced by the example. Undo cannot bring it back.", confirmLabel: "Replace" }),
});

export const ideManageSource = defineAgentTool({
  name: "ide_manage_source",
  title: "Save or open a program",
  description:
    "Save, open or delete a program saved by name. Saving over a name or deleting asks first.",
  inputSchema: s.object(
    { op: s.enumOf(["save", "open", "delete"]), name: s.string({ minLength: 1, maxLength: 120, description: "The saved program's name" }) },
    { required: ["op", "name"] },
  ),
  effect: "destructive",
  confirm: ({ op, name }) =>
    op === "delete"
      ? { title: `Delete ${quoteName(name)}?`, message: "The saved program is deleted for good.", confirmLabel: "Delete" }
      : { title: `Replace ${quoteName(name)}?`, message: "A program saved under this name is written over.", confirmLabel: "Replace" },
});

export const ideManageProject = defineAgentTool({
  name: "ide_manage_project",
  title: "Work with projects",
  description:
    "Create, select or delete projects, and add, open or delete their files. Deleting, or opening over unsaved edits, asks first.",
  inputSchema: s.object(
    {
      op: s.enumOf(["create", "select", "delete", "add_file", "open_file", "delete_file"]),
      project: s.string({ minLength: 1, description: "The project's name, or for create its new name" }),
      file: s.string({ minLength: 1, description: "For the file operations: the file's name" }),
    },
    { required: ["op", "project"] },
  ),
  effect: "destructive",
  confirm: ({ op, project, file }) =>
    op === "delete"
      ? { title: `Delete ${quoteName(project)}?`, message: "The project and all its files are deleted for good.", confirmLabel: "Delete" }
      : op === "delete_file"
        ? { title: `Delete ${quoteName(file ?? "")}?`, message: `The file is deleted from ${quoteName(project)} for good.`, confirmLabel: "Delete" }
        : { title: "Replace the program?", message: "Unsaved edits in the editor are replaced by the file.", confirmLabel: "Open" },
});

export const ideImportProject = defineAgentTool({
  name: "ide_import_project",
  title: "Import a project",
  description: "Import a project from a ZIP. It is added beside the others.",
  inputSchema: s.object({ file: fileArgument("The project ZIP, as Export Project writes it") }, { required: ["file"] }),
  effect: "edit",
});

export const ideOpenShareLink = defineAgentTool({
  name: "ide_open_share_link",
  title: "Open a share link",
  description: "Open a program from a share link. It replaces the program in the editor, so it asks first.",
  inputSchema: s.object({ url: s.string({ minLength: 1, description: "A link with #share=, or just its hash" }) }, { required: ["url"] }),
  effect: "destructive",
  confirm: () => ({
    title: "Open the shared program?",
    message: "It replaces the program in the editor, and editing it replaces the one saved for its machine.",
    confirmLabel: "Open",
  }),
});

export const IDE_PROGRAM_SPECS = [
  ideGetState,
  ideReadSource,
  ideWriteSource,
  ideSetOptions,
  ideSwitchMachine,
  ideBuild,
  ideGetBuild,
  ideGetReference,
  ideLoadExample,
] as const;

export const IDE_FILE_SPECS = [ideExportFile, ideManageSource, ideManageProject, ideImportProject, ideOpenShareLink] as const;

export const IDE_SPECS = [...IDE_PROGRAM_SPECS, ...IDE_FILE_SPECS] as const;

export const AGENT_SURFACES = { "/tools/ide": IDE_SPECS } satisfies AgentSurfaces;
