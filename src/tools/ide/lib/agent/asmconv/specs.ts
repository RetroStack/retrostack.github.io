/**
 * The Assembly Converter's agent tools.
 *
 * The converter keeps no document: its source pane is scratch text that is
 * never saved, and the page's own Clear, Swap and Load example replace it
 * without asking. Its tools are therefore edits, not destructive.
 *
 * @module tools/ide/lib/agent/asmconv/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { CONVERTER_EXAMPLES } from "@/tools/ide/lib/converter-examples";
import { getAvailableVariants } from "@/tools/ide/lib/core/converter/converter";

export const CONVERTER_SYNTAXES = getAvailableVariants().flatMap((cpu) => cpu.variants.map((variant) => variant.variant)) as [string, ...string[]];

const EXAMPLE_NAMES = CONVERTER_EXAMPLES.map((example) => example.label) as [string, ...string[]];

export const asmconvListSyntaxes = defineAgentTool({
  name: "asmconv_list_syntaxes",
  title: "List the syntaxes",
  description: "List the CPUs and assembler syntaxes the converter knows, and which CPUs each converts to. Also returns the page's current choice.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: false,
});

/**
 * The page keeps no history, so source that is replaced cannot be brought
 * back. Asked only when what is replaced is text the user typed: not an empty
 * pane, and not an example nobody has changed.
 */
const REPLACE_SOURCE = {
  title: "Replace the Source?",
  message: "The source pane holds text that is not one of the examples. The converter keeps no history, so it cannot be brought back.",
  confirmLabel: "Replace",
};

export const asmconvConvert = defineAgentTool({
  name: "asmconv_convert",
  title: "Convert",
  description:
    'Convert assembly source from one syntax to another, on the page. Fields left out keep what the page has; from "auto" detects the source\'s syntax, as Detect does. Returns the output (paged) with any warnings. Asks first when source would replace text the user typed.',
  inputSchema: s.object({
    source: s.string({ description: "The assembly source; replaces the source pane", maxLength: 1_000_000 }),
    file: fileArgument("A source file to convert, in place of source"),
    from: s.enumOf([...CONVERTER_SYNTAXES, "auto"], { description: "The source's syntax, or auto to detect it" }),
    to: s.enumOf(CONVERTER_SYNTAXES, { description: "The syntax to convert to" }),
    ...pageArguments,
  }),
  effect: "destructive",
  confirm: () => REPLACE_SOURCE,
  untrustedOutput: true,
});

export const asmconvGetText = defineAgentTool({
  name: "asmconv_get_text",
  title: "Read the source or output",
  description: "Read the source pane or the converted output, a page at a time. The output is what Copy copies.",
  inputSchema: s.object({ which: s.enumOf(["source", "output"]), ...pageArguments }, { required: ["which"] }),
  effect: "read",
  untrustedOutput: true,
});

export const asmconvExportOutput = defineAgentTool({
  name: "asmconv_export_output",
  title: "Export the output",
  description: "Export the converted output as an .asm file, as Download does. Returns its text (paged); download: true saves it.",
  inputSchema: s.object({ download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

export const asmconvLoadExample = defineAgentTool({
  name: "asmconv_load_example",
  title: "Load an example",
  description: `Load a sample program as the source, with its syntax, and convert it. Asks first when it would replace text the user typed. Examples: ${EXAMPLE_NAMES.join("; ")}.`,
  inputSchema: s.object({ name: s.enumOf(EXAMPLE_NAMES) }, { required: ["name"] }),
  effect: "destructive",
  untrustedOutput: false,
  confirm: () => REPLACE_SOURCE,
});

export const asmconvSwap = defineAgentTool({
  name: "asmconv_swap",
  title: "Swap the sides",
  description: "Swap the source and target sides, as the swap button does. The output becomes the source and is converted back. Asks first when that replaces text the user typed.",
  inputSchema: s.object({ ...pageArguments }),
  effect: "destructive",
  confirm: () => REPLACE_SOURCE,
  untrustedOutput: true,
});

export const ASMCONV_SPECS = [asmconvListSyntaxes, asmconvConvert, asmconvGetText, asmconvExportOutput, asmconvLoadExample, asmconvSwap] as const;

export const AGENT_SURFACES = { "/tools/assembly-converter": ASMCONV_SPECS } satisfies AgentSurfaces;
