/**
 * The Character ROM Editor importers' agent tools: one per importer, each
 * taking what its page's steps ask for. A call previews what it would import,
 * or saves it as Save & Edit and Save to Library do.
 *
 * @module tools/character-editor/lib/agent/importSpecs
 */

import { fileArgument } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { BitDirection, ByteOrder, PaddingDirection } from "@/core/lib/rom/types";
import { EXAMPLE_FILES } from "@/tools/character-editor/lib/import/importFiles";

const PADDINGS = ["left", "right"] as const satisfies readonly PaddingDirection[];
const BIT_DIRECTIONS = ["msb", "lsb"] as const satisfies readonly BitDirection[];
const BYTE_ORDERS = ["big", "little"] as const satisfies readonly ByteOrder[];
const CELL = (what: string) => s.integer({ minimum: 1, maximum: 16, description: `${what} in pixels` });

/** The metadata step, previewing, and where a save goes: the same on every importer. */
const COMMON = {
  name: s.string({ minLength: 1, maxLength: 200, description: "The set's name (default: the one the importer suggests)" }),
  description: s.string({ maxLength: 2000 }),
  manufacturer: s.string({ maxLength: 100 }),
  system: s.string({ maxLength: 100 }),
  chip: s.string({ maxLength: 100 }),
  locale: s.string({ maxLength: 100 }),
  source: s.string({ maxLength: 200, description: 'Where it came from (blank means "yourself")' }),
  tags: s.array(s.string({ minLength: 1, maxLength: 100 }), { maxItems: 50 }),
  preview: s.boolean({ description: "Only return what would be imported, glyphs as rows of # and ., without saving" }),
  glyphOffset: s.integer({ minimum: 0, description: "First character a preview returns" }),
  glyphLimit: s.integer({ minimum: 0, maximum: 256, description: "Characters a preview returns (default 16)" }),
  open: s.boolean({ description: "After saving, open the set in the editor (default), or go to the library as Save to Library does" }),
};

/** How bytes become pixels, for the binary and text importers. */
const ENCODING = {
  width: CELL("Character width (default 8)"),
  height: CELL("Character height (default 8)"),
  padding: s.enumOf(PADDINGS, { description: "Which side of a byte a narrow row sits on (default right)" }),
  bitDirection: s.enumOf(BIT_DIRECTIONS, { description: "Which bit is the leftmost pixel (default msb)" }),
  byteOrder: s.enumOf(BYTE_ORDERS, { description: "Byte order of rows wider than 8 pixels (default big)" }),
};

export const charromImportBinary = defineAgentTool({
  name: "charrom_import_binary",
  title: "Import a binary ROM",
  description:
    "Import a character set from a raw ROM dump, a sample ROM, or bytes the Binary ROM Editor sent here. As the Binary ROM File importer does.",
  inputSchema: s.object({
    file: fileArgument("The ROM dump; leave out for example or the bytes the Binary ROM Editor sent"),
    example: s.enumOf(EXAMPLE_FILES.map((example) => example.name) as [string, ...string[]], { description: "A sample ROM to import instead of a file" }),
    ...ENCODING,
    ...COMMON,
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const charromImportText = defineAgentTool({
  name: "charrom_import_text",
  title: "Import bytes from code",
  description: "Import a character set from byte values pasted from C, JavaScript or assembly source. Takes 0x18, $18, 24 or 0b00011000.",
  inputSchema: s.object(
    {
      text: s.string({ minLength: 1, maxLength: 1_000_000, description: "The byte values, separated by commas, spaces or braces" }),
      ...ENCODING,
      ...COMMON,
    },
    { required: ["text"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});
