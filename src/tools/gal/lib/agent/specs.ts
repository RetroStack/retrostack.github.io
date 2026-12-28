/**
 * The GAL Assembler's agent tools.
 *
 * Ten tools cover the page: read and write the source, open a .pld, save the
 * source to Files, load an example, read any part of the compiler output,
 * export the source and the JEDEC file, open a .jed file to look at, and
 * change the view.
 *
 * The source is the document, and the page keeps one copy of it: what the
 * editor holds, stored as it changes. A replacement goes on the editor's
 * undo stack, so Ctrl+Z brings the old source back - until the page is
 * reloaded, which keeps the new one and forgets the stack. Replacing the
 * source is therefore destructive, as it is in the IDE, and asked about only
 * when the source is somebody's design: not an example nobody has changed,
 * and not what an agent's own call wrote.
 *
 * @module tools/gal/lib/agent/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool, type AgentConfirmation } from "@/core/agent/lib/types";
import { GAL_OUTPUT_PARTS } from "@/tools/gal/lib/agent/output";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { GAL_OUTPUT_TAB_IDS } from "@/tools/gal/lib/outputTabs";

const EXAMPLE_NAMES = EXAMPLES.map((example) => example.name) as [string, ...string[]];

/** What is asked before a design somebody wrote is replaced: by an agent's call, and by the page's own Examples menu. */
export const REPLACE_SOURCE: AgentConfirmation = {
  title: "Replace the Source?",
  message:
    "The editor holds a design that is not one of the examples, and the page keeps no other copy of it. Undo in the editor brings it back only until the page is reloaded.",
  confirmLabel: "Replace",
};

export const galGetSource = defineAgentTool({
  name: "gal_get_source",
  title: "Read the source",
  description:
    "Read the GAL source in the editor, a page at a time; pass nextOffset as offset for the next page. " +
    "file is the file in Files the source belongs to (its path, and unsaved: whether the source differs from it), or null where it has none.",
  inputSchema: s.object({ ...pageArguments }),
  effect: "read",
  untrustedOutput: true,
});

export const galSetSource = defineAgentTool({
  name: "gal_set_source",
  title: "Write the source",
  description:
    "Replace the GAL source in the editor and compile it. Returns the compile summary: device and checksums, or each error with its line. Asks first over a design the user wrote; Ctrl+Z in the editor undoes it until the page is reloaded.",
  inputSchema: s.object(
    {
      text: s.string({
        description: "The whole .pld source: device line, signature, pin names, equations, then DESCRIPTION",
        maxLength: 200_000,
      }),
    },
    { required: ["text"] },
  ),
  effect: "destructive",
  confirm: () => REPLACE_SOURCE,
  untrustedOutput: true,
});

export const galOpenFile = defineAgentTool({
  name: "gal_open_file",
  title: "Open a .pld file",
  description:
    "Open a .pld file as the source and compile it, as Open .pld does. Returns the compile summary. Asks first over a design the user wrote, unless Files holds it as it is. " +
    "A GAL source given by its path in Files becomes the open file, as the bar's Open makes it: gal_save_file then writes it back. Any other file there, and one given as text or base64, is read as a source that belongs to no file.",
  inputSchema: s.object({ file: fileArgument("The .pld file") }, { required: ["file"] }),
  effect: "destructive",
  confirm: () => REPLACE_SOURCE,
  untrustedOutput: true,
});

/**
 * What is asked before an agent's save writes over what a file in Files
 * holds: Files keeps no earlier version. The binding names the file.
 */
export const SAVE_OVER_FILE: AgentConfirmation = {
  title: "Save Over the File?",
  message: "The source's file in Files is replaced by the source in the editor. Files keeps no earlier version of it.",
  confirmLabel: "Save",
};

export const galSaveFile = defineAgentTool({
  name: "gal_save_file",
  title: "Save the source to Files",
  description:
    "Save the source to its file in Files, as Save does, or to a new file there with path. " +
    "Without path it writes the file gal_get_source names, and is refused where there is none or it is locked. It asks first before it changes what the file holds. " +
    "With path it makes a new file and opens it, as Save As does: a path that is taken is refused, the folder has to be there, and .pld is added to a name with no extension. Returns the file's path.",
  inputSchema: s.object({
    path: s.string({ minLength: 2, maxLength: 1000, description: "Where to save a new file, as a path in Files: /GAL/decoder.pld (default: the open file)" }),
  }),
  // A file in Files has no undo: what a save writes over is gone.
  effect: "destructive",
  confirm: () => SAVE_OVER_FILE,
  untrustedOutput: true,
});

export const galLoadExample = defineAgentTool({
  name: "gal_load_example",
  title: "Load an example",
  description: `Replace the source with a built-in example and compile it. Returns the compile summary. Asks first over a design the user wrote. Examples: ${EXAMPLE_NAMES.join(", ")}.`,
  inputSchema: s.object({ name: s.enumOf(EXAMPLE_NAMES) }, { required: ["name"] }),
  effect: "destructive",
  confirm: () => REPLACE_SOURCE,
  untrustedOutput: true,
});

export const galGetOutput = defineAgentTool({
  name: "gal_get_output",
  title: "Read the compiler output",
  description:
    "Read the compiler output: a summary or errors, JEDEC text, pins, OLMC equations, terms or a fuse. Parts: summary (device and checksums, or each error with its line), jedec (paged; as the JEDEC tab shows it, with the security fuse where its switch is on), pins (each with its columns in the AND array, where it feeds it), olmcs (with traced equations), terms (active product terms, each with its role: output, or E, CLK, ARST or APRST for a control row, or AR or SP for a GAL22V10's reset and preset of every register, which have no olmc), fuse (one fuse by index). Every part but the summary needs a source that compiles. While a .jed file is open (gal_open_jedec), every part describes that file, and the summary names it.",
  inputSchema: s.object(
    {
      part: s.enumOf(GAL_OUTPUT_PARTS),
      fuse: s.integer({ description: 'The fuse index, for part "fuse"', minimum: 0 }),
      ...pageArguments,
    },
    { required: ["part"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const galExportSource = defineAgentTool({
  name: "gal_export_source",
  title: "Export the source file",
  description: "Get the source as a .pld file's text, named after its device, as Save .pld does. Pass download: true to also save it as a .pld file.",
  inputSchema: s.object({ download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

export const galExportJedec = defineAgentTool({
  name: "gal_export_jedec",
  title: "Export the JEDEC file",
  description:
    "Get the compiled JEDEC fuse map as text, named after its device. Pass download: true to also save it as a .jed file. " +
    "securityFuse: true writes it with the security fuse set, which locks the programmed part; left out, the file is as the JEDEC tab's Security fuse switch is set. The result says which. " +
    "While a .jed file is open, that file is what the JEDEC tab shows and what this gives, as it is.",
  inputSchema: s.object({
    securityFuse: s.boolean({ description: "Set the security fuse (*G1) in this file: a part programmed from it cannot be read back. Default: as the JEDEC tab's switch is set" }),
    download: downloadArgument,
    ...pageArguments,
  }),
  effect: "export",
  untrustedOutput: true,
});

export const galOpenJedec = defineAgentTool({
  name: "gal_open_jedec",
  title: "Open a .jed file",
  description:
    "Open a JEDEC fuse map (.jed) to look at, as Open .jed does; the source is not changed. " +
    "The output tabs, gal_get_output and gal_export_jedec then show the design its fuses program, with pins named P1, P2 and so on (a fuse map holds no names), " +
    'until the source changes or gal_set_view closes it with jedecFile "close". Returns its device, mode and checksums, and a note where its stated checksum does not fit its fuses.',
  inputSchema: s.object({ file: fileArgument("The .jed file: a fuse map for a GAL16V8, GAL20V8, GAL22V10 or GAL20RA10") }, { required: ["file"] }),
  effect: "view",
  untrustedOutput: true,
});

export const galSetView = defineAgentTool({
  name: "gal_set_view",
  title: "Change the view",
  description: "Show an output tab, zoom the internals view, or close an opened .jed file. Tabs: jedec, fuse, pin, chip, internals. The result's showing says whose output the tabs show: source, file, or last-build, the build a source with errors last made (it stays on screen; the other tools still give the errors).",
  inputSchema: s.object({
    tab: s.enumOf(GAL_OUTPUT_TAB_IDS),
    zoom: s.enumOf(["in", "out", "reset", "fit"], { description: "Zoom the internals view; shows it first" }),
    jedecFile: s.enumOf(["close"], { description: "close: go back from a .jed file opened with gal_open_jedec to the output of the source" }),
  }),
  effect: "view",
  untrustedOutput: false,
});

export const GAL_SPECS = [galGetSource, galSetSource, galOpenFile, galSaveFile, galLoadExample, galGetOutput, galExportSource, galExportJedec, galOpenJedec, galSetView] as const;

export const AGENT_SURFACES = { "/tools/gal": GAL_SPECS } satisfies AgentSurfaces;
