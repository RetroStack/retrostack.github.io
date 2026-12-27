/**
 * The Tape Converter's agent tools.
 *
 * The page holds one tape and saves nothing: opening another replaces it
 * without asking, and the file it came from is untouched. Its tools are
 * therefore edits, not destructive.
 *
 * @module tools/ide/lib/agent/tape/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { ACCEPTED_EXTENSIONS } from "@/tools/ide/lib/tape-converter/constants";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";

const ENCODING_IDS = encodingAdapters.map((adapter) => adapter.id) as [string, ...string[]];

/** What the source-encoding dropdown's empty choice does: decode nothing. */
export const NO_ENCODING = "none";

export const tapeOpenFile = defineAgentTool({
  name: "tape_open_file",
  title: "Open a tape",
  description: `Open a tape file (${ACCEPTED_EXTENSIONS.split(",").join(" ")}), as dropping it on the page does. It replaces the open tape; returns its format and what was decoded. warnings lists what the reader left out of the tape, such as a TZX block it does not play. decodeProblems lists what the tape's own checks say of what was decoded: a checksum that fails, bytes that fail their parity, records mended from a second copy.`,
  inputSchema: s.object({ file: fileArgument("The tape file") }, { required: ["file"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const tapeGetTape = defineAgentTool({
  name: "tape_get_tape",
  title: "Read the open tape",
  description:
    "Read the open tape as the page shows it: format, duration, encoding, decoded data and conversions. Also names the file, and any BASIC found.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const tapeListFormats = defineAgentTool({
  name: "tape_list_formats",
  title: "List formats and encodings",
  description: "List the tape formats the page reads, its encodings, the systems' clocks and the output formats.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: false,
});

export const tapeSetEncoding = defineAgentTool({
  name: "tape_set_encoding",
  title: "Choose the source encoding",
  description: `Choose the encoding to decode the open tape with, as the Source encoding dropdown does. "${NO_ENCODING}" decodes nothing, as its empty choice does, and shows a data pack (.ddp), which is its data, as the file itself. Returns what it decoded, with decodeProblems: what the tape's checksums, parity bits and second copies say of it.`,
  inputSchema: s.object(
    { encoding: s.enumOf([...ENCODING_IDS, NO_ENCODING], { description: "An encoding id from tape_list_formats" }) },
    { required: ["encoding"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const tapeGetContent = defineAgentTool({
  name: "tape_get_content",
  title: "Read the decoded data",
  description: "Read what the tape decoded to, as the Hex Dump or the BASIC tab shows it, a page at a time.",
  inputSchema: s.object({ tab: s.enumOf(["hex", "basic"], { description: "hex for the bytes, basic for the listing" }), ...pageArguments }, { required: ["tab"] }),
  effect: "read",
  untrustedOutput: true,
});

export const tapeSetView = defineAgentTool({
  name: "tape_set_view",
  title: "Show a tab",
  description: "Show the waveform, the hex dump or the BASIC listing on the page, as its tabs do. A tab with nothing to show is refused.",
  inputSchema: s.object({ tab: s.enumOf(["waveform", "hex", "basic"]) }, { required: ["tab"] }),
  effect: "view",
  untrustedOutput: false,
});

export const tapeConvertTape = defineAgentTool({
  name: "tape_convert_tape",
  title: "Convert the tape",
  description:
    "Convert the open tape to WAV or CSW, as it is or re-encoded for another system, as the buttons do. to: raw gives what the tape decoded to as a file, as the Hex Dump tab's Download does. Returns the file up to 64 KB; download: true saves it.",
  inputSchema: s.object(
    {
      to: s.enumOf(["wav", "csw", "raw"], {
        description: "wav: 44.1 kHz 16-bit PCM; csw: RLE-compressed transitions; raw: the decoded bytes, a TRS-80 tape as a .cas with its leader and any other as a .bin",
      }),
      encoding: s.enumOf(ENCODING_IDS, { description: "Re-encode the decoded data in this encoding; leave out to keep the tape's own timing" }),
      download: downloadArgument,
    },
    { required: ["to"] },
  ),
  effect: "export",
  untrustedOutput: true,
});

export const tapeConvertAll = defineAgentTool({
  name: "tape_convert_all",
  title: "Convert all",
  description: "Make every conversion the page offers, as Convert All does, and list each size or failure. Nothing is saved.",
  inputSchema: s.object({}),
  // Not a read, though it returns no bytes: it builds each file and fills the page's list of them.
  effect: "export",
  untrustedOutput: true,
});

export const TAPE_SPECS = [
  tapeOpenFile,
  tapeGetTape,
  tapeListFormats,
  tapeSetEncoding,
  tapeGetContent,
  tapeSetView,
  tapeConvertTape,
  tapeConvertAll,
] as const;

export const AGENT_SURFACES = { "/tools/tape-converter": TAPE_SPECS } satisfies AgentSurfaces;
