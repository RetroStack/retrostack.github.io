/**
 * The Assembly IDE's agent tools.
 *
 * The program is the document. Each machine keeps its own, autosaved as it is
 * edited, so switching machines loses nothing. A program replaced wholesale
 * (by a write, an example, a share link or a file opened over unsaved edits)
 * is destructive: the editor's undo brings the old one back only while its
 * panel stays open on that program and the page is not reloaded, and the
 * autosave has already stored the new one. So is a saved file, project,
 * layout or machine state written over or deleted, a user ROM replaced, and
 * output cleared, none of which undo reaches at all.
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
import {
  deleteLayoutQuestion,
  deleteStateQuestion,
  deleteProjectFileQuestion,
  deleteProjectQuestion,
  deleteSavedSourceQuestion,
  REPLACE_PROGRAM_QUESTION,
  replaceLayoutQuestion,
  replaceSavedSourceQuestion,
  replaceStateQuestion,
  saveOverFileQuestion,
} from "@/tools/ide/lib/confirm-questions";
import { BLANK_DISK_FORMATS } from "@/tools/ide/lib/blank-disk";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";
import { ALL_PANEL_IDS } from "@/tools/ide/lib/default-layout";
import { getMachineIds } from "@/tools/ide/lib/machine-manifest";
import { PROGRAM_FORMATS, PROGRAM_FORMAT_IDS } from "@/tools/ide/lib/program-formats";

registerAllCpus();

export const IDE_MACHINES = getMachineIds() as [string, ...string[]];
export const IDE_SYNTAXES = [...new Set(getAllCpus().flatMap((cpu) => cpu.syntaxProfiles.map((profile) => profile.variant as string)))] as [
  string,
  ...string[],
];
export const IDE_PANELS = ALL_PANEL_IDS as [string, ...string[]];
export const IDE_CONVERTERS = ["assembly-converter", "disassembler", "tape-converter", "disk-converter"] as const;

const MODES = ["assembly", "basic"] as const;
const address = (description: string) => s.integer({ minimum: 0, maximum: 0xffff, description });
const byte = s.integer({ minimum: 0, maximum: 255 });

// --- The program ------------------------------------------------------------

export const ideGetState = defineAgentTool({
  name: "ide_get_state",
  title: "Read the IDE's state",
  description:
    "Read the IDE's state: machine, run state, registers, last build and open file. Start here; it also says what the machine is waiting for, such as missing ROMs. machine.audio is needs-user-gesture while the browser holds the machine's sound back until the page has been clicked. " +
    "editor.file is the file in Files the assembly program belongs to (its path, and unsaved: whether the program differs from it), or null.",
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
    "Write the program in the editor, whole or by lines. Without fromLine and toLine it replaces all of it; lines count from 1, and toLine = fromLine - 1 inserts before fromLine. Asks first when it replaces a program the agent did not write. file opens a source file whole instead, as Open File does: a .bas in the BASIC program, anything else in the assembly one. " +
    "An assembly source given by its path in Files becomes the assembly program's file, as the strip's Open makes it: ide_save_file then writes it back. Any other file is opened as a program that belongs to no file.",
  inputSchema: s.object(
    {
      text: s.string({ description: "The new text; or give file" }),
      file: fileArgument("A source file to open in place of text: a .bas is a BASIC program, anything else assembly"),
      mode: s.enumOf(MODES, { description: "Which program; defaults to the editor's mode" }),
      fromLine: s.integer({ minimum: 1, description: "First line replaced; with toLine" }),
      toLine: s.integer({ minimum: 0, description: "Last line replaced; with fromLine" }),
    },
    {},
  ),
  effect: "destructive",
  // With a file, its result gives the name the file was opened under.
  untrustedOutput: true,
  confirm: () => REPLACE_PROGRAM_QUESTION,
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
  untrustedOutput: true,
});

export const ideSwitchMachine = defineAgentTool({
  name: "ide_switch_machine",
  title: "Switch machine",
  description:
    "Switch to another machine and wait until it is loaded. Its own program comes back; the current one is kept for when you return.",
  inputSchema: s.object({ machine: s.enumOf(IDE_MACHINES, { description: "The machine; ide_get_reference lists them" }) }, { required: ["machine"] }),
  effect: "edit",
  untrustedOutput: false,
});

export const ideBuild = defineAgentTool({
  name: "ide_build",
  title: "Assemble",
  description:
    "Assemble or compile the program into the machine; run: true is Build & Run. Returns the errors, the size and where it loaded. Run on a machine with a speech synthesiser adds audio: needs-user-gesture and a note while the user has not clicked the page.",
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
    "Export the program, binary, listing, project, log, tape, screenshot or share link. download: true saves it. The binary comes as the machine's own kind of file (a PRG on a C64, a CMD on a TRS-80, S19 on a SWTPC, else the bytes alone) unless format says another. A CMD is named .cmd.bin, since Windows runs a .cmd as a script. A share link comes with its length's status; tooBig means it would not arrive whole.",
  inputSchema: s.object(
    {
      kind: s.enumOf(["source", "binary", "listing", "project", "log_csv", "cassette_recording", "screenshot", "share_link"], {
        description: "What to export; source and share_link are the program the editor shows, assembly or BASIC",
      }),
      format: s.enumOf(PROGRAM_FORMAT_IDS, {
        description: `For binary: ${PROGRAM_FORMAT_IDS.map((id) => `${id}, ${PROGRAM_FORMATS[id].description}`).join("; ")}. hex and s19 come as text`,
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
    "Load an example or a tutorial step into the editor. ide_get_reference lists both. Asks first over a program the agent did not write. A tutorial loads only on a machine whose processor runs its code: ide_get_reference says which fit.",
  inputSchema: s.object({
    example: s.integer({ minimum: 0, description: "Index of the machine's example for the editor's mode" }),
    tutorial: s.string({ description: "A tutorial's id, with step" }),
    step: s.integer({ minimum: 0, description: "The tutorial step, from 0" }),
  }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: () => ({ title: "Replace the program?", message: "The program in the editor is replaced by the example. Undo cannot bring it back.", confirmLabel: "Replace" }),
});

export const ideManageSource = defineAgentTool({
  name: "ide_manage_source",
  title: "Save or open a program",
  description:
    "Save, open or delete a program saved by name. Save stores the program the editor shows, assembly or BASIC, and open shows it again in that mode. Saving over a name or deleting asks first.",
  inputSchema: s.object(
    { op: s.enumOf(["save", "open", "delete"]), name: s.string({ minLength: 1, maxLength: 120, description: "The saved program's name" }) },
    { required: ["op", "name"] },
  ),
  effect: "destructive",
  untrustedOutput: true,
  confirm: ({ op, name }) =>
    op === "delete"
      ? deleteSavedSourceQuestion(name)
      : op === "open"
        ? { title: `Open ${quoteName(name)}?`, message: "The editor has edits that are not saved yet, and opening another program may lose them.", confirmLabel: "Open" }
        : replaceSavedSourceQuestion(name),
});

export const ideSaveFile = defineAgentTool({
  name: "ide_save_file",
  title: "Save the assembly program to Files",
  description:
    "Save the assembly program to its file in Files, as Save does, or to a new file there with path. " +
    "Without path it writes the file ide_get_state names as editor.file, and is refused where there is none or it is locked. It asks first before it writes over that file. " +
    "With path it makes a new file and takes it as the program's, as Save As does: a path that is taken is refused, the folder has to be there, and .asm is added to a name with no extension. " +
    "Refused while the editor shows the BASIC program or a project's file, which is saved in its project. For a file to download, use ide_export_file.",
  inputSchema: s.object({
    path: s.string({ minLength: 2, maxLength: 1000, description: "Where to save a new file, as a path in Files: /Assembly/blinker.asm (default: the program's file)" }),
  }),
  // A file in Files has no undo: what a save writes over is gone.
  effect: "destructive",
  confirm: () => saveOverFileQuestion("the program's file"),
  untrustedOutput: true,
});

export const ideManageProject = defineAgentTool({
  name: "ide_manage_project",
  title: "Work with projects",
  description:
    "Create, select or delete projects, and add, open or delete their files. Creating or selecting opens the main file; edits to an open file are saved into the project. A file opens on the machine its project was made for, which the IDE switches to, and its INCLUDE lines read the project's other files. Deleting, or opening a file over unsaved edits, asks first.",
  inputSchema: s.object(
    {
      op: s.enumOf(["create", "select", "delete", "add_file", "open_file", "delete_file"]),
      project: s.string({ minLength: 1, description: "The project's name, or for create its new name" }),
      file: s.string({ minLength: 1, description: "For the file operations: the file's name" }),
    },
    { required: ["op", "project"] },
  ),
  effect: "destructive",
  untrustedOutput: true,
  confirm: ({ op, project, file }) =>
    op === "delete"
      ? deleteProjectQuestion(project)
      : op === "delete_file"
        ? deleteProjectFileQuestion(file ?? "", project)
        : { title: "Replace the program?", message: "Unsaved edits in the editor are replaced by the file.", confirmLabel: "Open" },
});

export const ideImportProject = defineAgentTool({
  name: "ide_import_project",
  title: "Import a project",
  description: "Import a project from a ZIP. It is added beside the others.",
  inputSchema: s.object({ file: fileArgument("The project ZIP, as Export Project writes it") }, { required: ["file"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const ideOpenShareLink = defineAgentTool({
  name: "ide_open_share_link",
  title: "Open a share link",
  description: "Open a program from a share link. It replaces the assembly or the BASIC program in the editor, so it asks first.",
  inputSchema: s.object({ url: s.string({ minLength: 1, description: "A link with #share=, or just its hash" }) }, { required: ["url"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: () => ({
    title: "Open the shared program?",
    message: "It replaces the program in the editor, and editing it replaces the one saved for its machine.",
    confirmLabel: "Open",
  }),
});

// --- Running and debugging ---------------------------------------------------

export const ideControl = defineAgentTool({
  name: "ide_control",
  title: "Run, pause or step",
  description:
    "Run, pause, step, reset or power-cycle the machine. Waits until it has, and returns the run state and PC. Starting a machine with a speech synthesiser on a page the user has not clicked adds audio: needs-user-gesture and a note: it runs, and its speech is not heard until they click.",
  inputSchema: s.object(
    { op: s.enumOf(["run", "pause", "step", "step_over", "step_out", "step_basic_line", "reset", "power"], { description: "power clears memory; reset does not" }) },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const ideSetRegister = defineAgentTool({
  name: "ide_set_register",
  title: "Set a register",
  description: "Set a CPU register.",
  inputSchema: s.object(
    { register: s.string({ minLength: 1, description: "Its name, as ide_get_state lists the registers" }), value: s.integer({ minimum: 0, maximum: 0xffff }) },
    { required: ["register", "value"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const ideReadMemory = defineAgentTool({
  name: "ide_read_memory",
  title: "Read memory",
  description: "Read memory as a hex dump. inspect adds the values at an address, as the Memory panel's inspector shows.",
  inputSchema: s.object(
    {
      address: address("Where to start"),
      length: s.integer({ minimum: 1, maximum: 4096, description: "Bytes to read (default 256)" }),
      space: s.string({ description: "Address space, such as io; ide_get_state lists them" }),
      inspect: address("An address in the range to read 8, 16 and 32-bit values at"),
    },
    { required: ["address"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const ideWriteMemory = defineAgentTool({
  name: "ide_write_memory",
  title: "Write memory",
  description: "Write bytes into memory. Multi-byte values go in the CPU's byte order.",
  inputSchema: s.object(
    {
      address: address("Where to write"),
      bytes: s.array(byte, { minItems: 1, maxItems: 4096, description: "The bytes" }),
      space: s.string({ description: "Address space; defaults to memory" }),
    },
    { required: ["address", "bytes"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const ideSearchMemory = defineAgentTool({
  name: "ide_search_memory",
  title: "Search memory",
  description: "Find a byte pattern in memory. Returns where it is.",
  inputSchema: s.object(
    {
      pattern: s.array(byte, { minItems: 1, maxItems: 64, description: "The bytes to find" }),
      from: address("Where to start (default 0)"),
      space: s.string({ description: "Address space; defaults to memory" }),
    },
    { required: ["pattern"] },
  ),
  effect: "read",
  untrustedOutput: false,
});

export const ideDisassemble = defineAgentTool({
  name: "ide_disassemble",
  title: "Disassemble",
  description: "Disassemble memory, by default at the PC.",
  inputSchema: s.object({ address: address("Where to start; defaults to the PC"), count: s.integer({ minimum: 1, maximum: 200, description: "Instructions (default 40)" }) }),
  effect: "read",
  untrustedOutput: true,
});

export const ideGetTrace = defineAgentTool({
  name: "ide_get_trace",
  title: "Read the execution trace",
  description:
    "Read the execution log, profile, bus reads and writes, or interrupts. Needs execution logging on (ide_set_settings). The log has every instruction run or stepped, and an INT or NMI entry for each interrupt taken.",
  inputSchema: s.object(
    {
      view: s.enumOf(["log", "profile", "bus", "interrupts"], { description: "Which panel's view" }),
      filter: s.string({ description: "For log: text to find in an address, instruction or register" }),
      limit: s.integer({ minimum: 1, maximum: 1000, description: "Entries, the latest (default 100)" }),
    },
    { required: ["view"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const ideGetDebugger = defineAgentTool({
  name: "ide_get_debugger",
  title: "Read the debugger",
  description: "Read breakpoints, watches, the stack, the call stack and BASIC variables.",
  inputSchema: s.object({ stackBytes: s.integer({ minimum: 2, maximum: 256, description: "Stack bytes to read, from the top of the stack down (default 32)" }) }),
  effect: "read",
  untrustedOutput: true,
});

export const ideEditBreakpoints = defineAgentTool({
  name: "ide_edit_breakpoints",
  title: "Edit breakpoints",
  description:
    "Add, remove, enable or disable breakpoints and watchpoints. set_action makes a breakpoint log an expression to the execution log and carry on, in place of pausing; ide_get_debugger says how often each was reached.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "remove", "enable", "disable", "set_condition", "set_action"]),
      kind: s.enumOf(["line", "address", "basic_line", "watchpoint"], { description: "What the breakpoint is on" }),
      line: s.integer({ minimum: 1, description: "For line or basic_line" }),
      address: address("For address or watchpoint"),
      condition: s.string({ description: "For add or set_condition on line or address: one register compared with a number, such as A == 0x42; a 6502 flag may stand for the register, as in C == 1" }),
      access: s.enumOf(["read", "write", "readwrite"], { description: "For a watchpoint: what access stops (default write)" }),
      size: s.integer({ minimum: 1, maximum: 0x10000, description: "For add on a watchpoint: how many bytes from the address it covers (default 1)" }),
      action: s.enumOf(["pause", "log"], { description: "For set_action on line or address" }),
      logExpression: s.string({ description: "For set_action log: what to log each time, such as A or (HL). Optional" }),
    },
    { required: ["op", "kind"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const ideEditWatches = defineAgentTool({
  name: "ide_edit_watches",
  title: "Edit watches",
  description: "Add or remove a watch expression. Values update each time the machine pauses; one added to a paused machine has its value at once.",
  inputSchema: s.object(
    { op: s.enumOf(["add", "remove"]), expression: s.string({ minLength: 1, description: "For add, such as HL, (HL), $4000 or w$4000" }), id: s.string({ description: "For remove; ide_get_debugger lists them" }) },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const ideEvaluate = defineAgentTool({
  name: "ide_evaluate",
  title: "Evaluate expressions",
  description:
    "Evaluate expressions such as HL, (HL) or $4000 on the machine. As watches take them: registers and pairs, a byte at (HL) or $4000, a range $4000-$4003, a word w$4000; one it cannot read gives ??.",
  inputSchema: s.object({ expressions: s.array(s.string({ minLength: 1 }), { minItems: 1, maxItems: 20 }) }, { required: ["expressions"] }),
  effect: "read",
  untrustedOutput: true,
});

// --- The machine's devices ---------------------------------------------------

export const ideReadOutput = defineAgentTool({
  name: "ide_read_output",
  title: "Read the screen or output",
  description: "Read the machine's screen, terminal, printer or BASIC output as text.",
  inputSchema: s.object(
    { device: s.enumOf(["screen", "terminal", "printer", "basic_output"], { description: "What to read" }), ...pageArguments },
    { required: ["device"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const ideClearOutput = defineAgentTool({
  name: "ide_clear_output",
  title: "Clear output",
  description: "Clear the printer's paper, the BASIC output or the terminal's screen.",
  inputSchema: s.object({ device: s.enumOf(["printer", "basic_output", "terminal"]) }, { required: ["device"] }),
  effect: "destructive",
  untrustedOutput: false,
  confirm: ({ device }) => ({
    title: device === "printer" ? "Clear the printer's paper?" : device === "terminal" ? "Clear the terminal's screen?" : "Clear the BASIC output?",
    message: "What is there now is gone for good.",
    confirmLabel: "Clear",
  }),
});

export const idePrintScreen = defineAgentTool({
  name: "ide_print_screen",
  title: "Print the screen",
  description:
    "Print what the screen shows onto the printer's paper, as the Screen Printer peripheral does. The machine needs that peripheral plugged in: ide_configure_machine does it. Answers with the lines printed; ide_read_output reads the paper.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: true,
});

export const ideSetJoystick = defineAgentTool({
  name: "ide_set_joystick",
  title: "Hold the joystick",
  description:
    "Hold or let go of the joystick's directions and its fire button. Each stays as it is set until it is set again, so let go when done. The machine needs the Joystick Interface plugged in: ide_configure_machine does it. A program reads the stick at port 0, each bit low while held: up 1, down 2, left 4, right 8, fire 16.",
  inputSchema: s.object({
    up: s.boolean({ description: "true holds it, false lets go; left out, it stays as it is" }),
    down: s.boolean(),
    left: s.boolean(),
    right: s.boolean(),
    fire: s.boolean(),
  }),
  effect: "edit",
  untrustedOutput: false,
});

export const ideTypeKeys = defineAgentTool({
  name: "ide_type_keys",
  title: "Type on the machine",
  description:
    "Type on the machine's keyboard, press its keypad's keys by label, or work its front panel. \\n is Enter in text. A trainer's keypad takes 0-9 and A-F in text, and any of its keys in keys, each by the label on it: [\"AD\", \"0\", \"2\", \"GO\"]. An Altair's or IMSAI's front panel takes switches, its sixteen switches as a number, and then its control switches in keys: EXAMINE, EXAMINE NEXT, DEPOSIT, DEPOSIT NEXT, RUN, STOP, SINGLE STEP, RESET. It answers with its lamps. A label the machine does not have is refused with the ones it has. to: \"terminal\" types text at the machine's serial terminal instead, as the Terminal panel's keys do: on a TRS-80 with the expansion interface that is its RS-232, not its keyboard. What is typed there waits in the machine's receiver, running or not.",
  inputSchema: s.object({
    text: s.string({ minLength: 1, maxLength: 1000, description: "The characters to type; this or keys" }),
    keys: s.array(s.string({ minLength: 1, maxLength: 16 }), { minItems: 1, maxItems: 200, description: "Keypad keys or front-panel control switches to press in order, by label" }),
    switches: s.integer({ minimum: 0, maximum: 65535, description: "A front panel's sixteen switches, set before any keys: the low eight are what DEPOSIT stores, the high eight what a program reads at port FF" }),
    holdMs: s.integer({ minimum: 10, maximum: 500, description: "How long each key is held (default 60)" }),
    to: s.enumOf(["keyboard", "terminal"], { description: "Where text is typed: the machine's keyboard (the default) or its serial terminal" }),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const ideUseCassette = defineAgentTool({
  name: "ide_use_cassette",
  title: "Use the cassette deck",
  description:
    "Load, record, stop, rewind or eject the cassette. load waits for the machine to read the tape: one it cannot read is refused with its reason, and warnings lists what the tape's reader left out of it, such as a TZX block it does not play. stop holds a playing tape where it is, and a TRS-80 takes it on when it next starts the motor; it ends a recording. rewind plays the tape again from its start. position and length count ticks of the machine's clock; positionSeconds and lengthSeconds say them as time. For a machine with a cassette interface: ide_get_state says which has one (hasCassette).",
  inputSchema: s.object(
    { op: s.enumOf(["load", "record", "stop", "rewind", "eject"]), file: fileArgument("For load: a .cas, .wav, .tap or another tape the deck reads") },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const ideUseDisk = defineAgentTool({
  name: "ide_use_disk",
  title: "Use the floppy drives",
  description:
    "Load, eject, create or save floppy disks. save gives a drive's disk back as the file it is now, with what the program wrote to it: inline up to 64 KB, or saved with download. Each drive's active says whether the machine has it in use now. For a machine with floppy drives: ide_get_state says which has them (hasDisk).",
  inputSchema: s.object(
    {
      op: s.enumOf(["load", "eject", "new", "save"]),
      drive: s.integer({ minimum: 0, maximum: 3, description: "For load, eject and save; new uses the first empty drive" }),
      file: fileArgument("For load: a .jv1, .jv3, .dmk or .dsk image"),
      format: s.enumOf(BLANK_DISK_FORMATS, { description: "For new (default jv1)" }),
      tracks: s.enumOf(["35", "40", "80"], { description: "For new (default 35)" }),
      download: downloadArgument,
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const ideUseWafer = defineAgentTool({
  name: "ide_use_wafer",
  title: "Use the Stringy Floppy",
  description:
    "Load, make, eject or save the Stringy Floppy's wafer. save gives the wafer back as the file it is now, with what a program wrote to it: inline up to 64 KB, or saved with download. The machine needs the Stringy Floppy plugged in: ide_configure_machine does it. It is a simplified drive: a program works it through port F8 (status and commands) and port F9 (data).",
  inputSchema: s.object(
    {
      op: s.enumOf(["load", "new", "eject", "save"]),
      file: fileArgument("For load: the wafer's bytes, up to 1 MB"),
      writeProtect: s.boolean({ description: "For load: whether a program's writes are refused (default false)" }),
      kilobytes: s.integer({ minimum: 1, maximum: 1024, description: "For new: the blank wafer's size (default 16)" }),
      download: downloadArgument,
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const ideSaveState = defineAgentTool({
  name: "ide_save_state",
  title: "Save the machine's state",
  description: "Save the machine's state in a named slot. Asks first before writing over a slot.",
  inputSchema: s.object({ slot: s.string({ minLength: 1, maxLength: 60 }) }, { required: ["slot"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: ({ slot }) => replaceStateQuestion(slot),
});

export const ideDeleteState = defineAgentTool({
  name: "ide_delete_state",
  title: "Delete a machine state",
  description: "Delete a saved machine state from its slot, for good. ide_get_reference with kind states lists the slots.",
  inputSchema: s.object({ slot: s.string({ minLength: 1, maxLength: 60 }) }, { required: ["slot"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: ({ slot }) => deleteStateQuestion(slot),
});

export const ideLoadState = defineAgentTool({
  name: "ide_load_state",
  title: "Load a machine state",
  description: "Restore the machine's state from a slot.",
  inputSchema: s.object({ slot: s.string({ minLength: 1, maxLength: 60 }) }, { required: ["slot"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const ideConfigureMachine = defineAgentTool({
  name: "ide_configure_machine",
  title: "Configure the machine",
  description:
    "Set peripherals, the character set, ROM choices and the lowercase mod. ide_get_reference lists the choices.",
  inputSchema: s.object({
    peripherals: s.array(s.object({ id: s.string({ minLength: 1 }), enabled: s.boolean() }, { required: ["id", "enabled"] }), { description: "Peripherals to plug in or out" }),
    charRom: s.object(
      {
        mode: s.enumOf(["default", "combinations", "named"]),
        bits: s.integer({ minimum: 0, description: "For combinations: the toggles' bits" }),
        named: s.integer({ minimum: 0, description: "For named: the set's slot" }),
      },
      { required: ["mode"], description: "The character set" },
    ),
    rom: s.object(
      { component: s.string({ minLength: 1 }), alternative: s.integer({ minimum: -1, description: "-1 for the component's own ROM" }) },
      { required: ["component", "alternative"], description: "A ROM component's built-in alternative" },
    ),
    lowercaseMod: s.boolean(),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const ideLoadRom = defineAgentTool({
  name: "ide_load_rom",
  title: "Supply a ROM",
  description:
    "Supply a ROM image the machine needs, or restore the default. Asks first before replacing a ROM you supplied. The answer carries a note when the image is not the size of the ROM.",
  inputSchema: s.object(
    { component: s.string({ minLength: 1, description: "The ROM's component, as ide_get_state lists missing ones" }), file: fileArgument("The ROM image"), restoreDefault: s.boolean() },
    { required: ["component"] },
  ),
  effect: "destructive",
  untrustedOutput: true,
  confirm: ({ component, restoreDefault }) => ({
    title: restoreDefault ? `Remove your ROM for ${quoteName(component)}?` : `Replace your ROM for ${quoteName(component)}?`,
    message: "The ROM image you supplied for this machine is gone for good.",
    confirmLabel: restoreDefault ? "Remove" : "Replace",
  }),
});

// --- The workspace -------------------------------------------------------------

export const ideSetSettings = defineAgentTool({
  name: "ide_set_settings",
  title: "Change settings",
  description:
    "Change display, speed and debugger settings. Fields left out stay.",
  inputSchema: s.object({
    fontSize: s.integer({ minimum: 10, maximum: 20 }),
    screenScale: s.integer({ minimum: 1, maximum: 3 }),
    phosphor: s.enumOf(["green", "amber", "white"]),
    crtEffects: s.boolean(),
    screenReaderText: s.boolean({ description: "Read the emulated screen's text to a screen reader" }),
    preset: s.enumOf(["Authentic", "Amber CRT", "Modern"]),
    turbo: s.boolean({ description: "Run as fast as the browser can" }),
    trackPC: s.boolean({ description: "Follow the PC in the debugger while running" }),
    executionLog: s.boolean({ description: "Record each instruction for ide_get_trace" }),
  }),
  effect: "view",
  untrustedOutput: false,
});

export const ideSetView = defineAgentTool({
  name: "ide_set_view",
  title: "Arrange panels",
  description:
    "Open panels, switch layouts and point the Memory and Disassembly panels.",
  inputSchema: s.object({
    open: s.array(s.enumOf(IDE_PANELS), { description: "Panels to open and bring forward" }),
    toggle: s.enumOf(["debug", "emulator"], { description: "Show or hide that group of panels" }),
    layout: s.string({ minLength: 1, description: "A saved layout's name, or Default" }),
    reset: s.boolean({ description: "Put the layout back as it started" }),
    memoryAddress: address("Where the Memory panel shows"),
    memorySpace: s.string({ description: "The Memory panel's address space" }),
    disassemblyAddress: address("Where the Disassembly panel starts"),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const ideManageLayout = defineAgentTool({
  name: "ide_manage_layout",
  title: "Save or delete a layout",
  description: "Save or delete a named panel layout. Default is the built-in layout and cannot be saved over.",
  inputSchema: s.object({ op: s.enumOf(["save", "delete"]), name: s.string({ minLength: 1, maxLength: 60 }) }, { required: ["op", "name"] }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: ({ op, name }) =>
    op === "delete" ? deleteLayoutQuestion(name) : replaceLayoutQuestion(name),
});

export const ideGoTo = defineAgentTool({
  name: "ide_go_to",
  title: "Open a converter",
  description: "Open the assembly, disassembler, tape or disk converter.",
  inputSchema: s.object({ page: s.enumOf(IDE_CONVERTERS) }, { required: ["page"] }),
  effect: "navigate",
  untrustedOutput: false,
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

export const IDE_FILE_SPECS = [ideExportFile, ideManageSource, ideSaveFile, ideManageProject, ideImportProject, ideOpenShareLink] as const;

export const IDE_DEBUG_SPECS = [
  ideControl,
  ideSetRegister,
  ideReadMemory,
  ideWriteMemory,
  ideSearchMemory,
  ideDisassemble,
  ideGetTrace,
  ideGetDebugger,
  ideEditBreakpoints,
  ideEditWatches,
  ideEvaluate,
] as const;

export const IDE_DEVICE_SPECS = [
  ideReadOutput,
  ideClearOutput,
  idePrintScreen,
  ideSetJoystick,
  ideTypeKeys,
  ideUseCassette,
  ideUseDisk,
  ideUseWafer,
  ideSaveState,
  ideLoadState,
  ideDeleteState,
  ideConfigureMachine,
  ideLoadRom,
  ideSetSettings,
  ideSetView,
  ideManageLayout,
  ideGoTo,
] as const;

export const IDE_SPECS = [...IDE_PROGRAM_SPECS, ...IDE_FILE_SPECS, ...IDE_DEBUG_SPECS, ...IDE_DEVICE_SPECS] as const;

export const AGENT_SURFACES = { "/tools/ide": IDE_SPECS } satisfies AgentSurfaces;
