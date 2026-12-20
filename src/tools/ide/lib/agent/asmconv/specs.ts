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
import { pageArguments } from "@/core/agent/lib/files";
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
});

export const asmconvConvert = defineAgentTool({
  name: "asmconv_convert",
  title: "Convert",
  description:
    'Convert assembly source from one syntax to another, on the page. Fields left out keep what the page has; from "auto" detects the source\'s syntax, as Detect does. Returns the output (paged) with any warnings.',
  inputSchema: s.object({
    source: s.string({ description: "The assembly source; replaces the source pane", maxLength: 1_000_000 }),
    from: s.enumOf([...CONVERTER_SYNTAXES, "auto"], { description: "The source's syntax, or auto to detect it" }),
    to: s.enumOf(CONVERTER_SYNTAXES, { description: "The syntax to convert to" }),
    ...pageArguments,
  }),
  effect: "edit",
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

export const asmconvLoadExample = defineAgentTool({
  name: "asmconv_load_example",
  title: "Load an example",
  description: `Load a sample program as the source, with its syntax, and convert it. Examples: ${EXAMPLE_NAMES.join("; ")}.`,
  inputSchema: s.object({ name: s.enumOf(EXAMPLE_NAMES) }, { required: ["name"] }),
  effect: "edit",
});

export const asmconvSwap = defineAgentTool({
  name: "asmconv_swap",
  title: "Swap the sides",
  description: "Swap the source and target sides, as the swap button does. The output becomes the source and is converted back.",
  inputSchema: s.object({ ...pageArguments }),
  effect: "edit",
  untrustedOutput: true,
});

export const ASMCONV_SPECS = [asmconvListSyntaxes, asmconvConvert, asmconvGetText, asmconvLoadExample, asmconvSwap] as const;

export const AGENT_SURFACES = { "/tools/assembly-converter": ASMCONV_SPECS } satisfies AgentSurfaces;
