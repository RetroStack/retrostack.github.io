/**
 * The Disk Converter's agent tools.
 *
 * The page holds one disk image and saves nothing: opening another image,
 * or Clear, replaces it without asking, and the file it came from is
 * untouched. Its tools are therefore edits, not destructive.
 *
 * @module tools/ide/lib/agent/disk/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { DISK_FORMATS } from "@/tools/ide/lib/disk-converter/convert";

const FORMAT_IDS = DISK_FORMATS.map((format) => format.id) as [string, ...string[]];

export const diskOpenFile = defineAgentTool({
  name: "disk_open_file",
  title: "Open a disk image",
  description:
    "Open a TRS-80 disk image (JV1, JV3, DMK or DSK), as dropping it on the page does. It replaces the open image; returns its format and geometry and what each conversion would lose (`conversions`), or why it is not a disk image.",
  inputSchema: s.object({ file: fileArgument("The disk image") }, { required: ["file"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const diskGetImage = defineAgentTool({
  name: "disk_get_image",
  title: "Read the open image",
  description:
    "Read the open disk image as the page shows it: name, format, size, geometry and any error. Also lists the formats, and for each one the image converts to, what the conversion would lose or why it is not offered.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const diskConvertImage = defineAgentTool({
  name: "disk_convert_image",
  title: "Convert the image",
  description:
    "Convert the open image to another format, as the Convert to buttons do. Returns the file inline up to 64 KB, with what the conversion left behind as `losses`; download: true saves it, as the buttons do. A format the disk cannot be written in is refused with the reason.",
  inputSchema: s.object(
    {
      to: s.enumOf(FORMAT_IDS, { description: `The format to convert to: ${DISK_FORMATS.map((format) => `${format.id} is ${format.name}`).join(", ")}` }),
      download: downloadArgument,
    },
    { required: ["to"] },
  ),
  effect: "export",
  untrustedOutput: true,
});

export const diskClearImage = defineAgentTool({
  name: "disk_clear_image",
  title: "Clear the image",
  description: "Close the open disk image, as Clear does. The file it came from is untouched.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: false,
});

export const DISK_SPECS = [diskOpenFile, diskGetImage, diskConvertImage, diskClearImage] as const;

export const AGENT_SURFACES = { "/tools/disk-converter": DISK_SPECS } satisfies AgentSurfaces;
