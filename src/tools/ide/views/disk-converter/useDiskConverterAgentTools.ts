/**
 * The Disk Converter page's agent tools.
 *
 * The page's state is a zustand store, so every binding reads it with
 * `getState()` and calls what the drop zone and the buttons call.
 *
 * @module tools/ide/views/disk-converter/useDiskConverterAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, readFileArgument } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { DISK_SPECS } from "@/tools/ide/lib/agent/disk/specs";
import { DISK_FORMATS } from "@/tools/ide/lib/disk-converter/convert";
import { convertOpenImage, openDiskImage } from "@/tools/ide/lib/disk-converter/session";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";

/**
 * The open image's format and geometry, the formats it converts to, and what
 * each conversion would lose or why it is not offered, as the page shows them.
 */
function imageInfo() {
  const state = useDiskConverterStore.getState();
  const targets = state.inputFormatId ? DISK_FORMATS.filter((format) => format.id !== state.inputFormatId) : [];
  return {
    size: state.inputFileSize,
    format: state.inputFormatId ? { id: state.inputFormatId, name: state.inputFormatName } : null,
    geometry: state.inputDiskInfo,
    convertsTo: targets.filter((format) => !state.conversions[format.id]?.refused).map((format) => format.id),
    conversions: targets.map((format) => ({ to: format.id, refused: state.conversions[format.id]?.refused ?? null, losses: state.conversions[format.id]?.losses ?? [] })),
  };
}

export function useDiskConverterAgentTools(): void {
  useAgentTools(DISK_SPECS, {
    disk_open_file: async ({ file }, ctx) => {
      const { name, bytes } = await readFileArgument(file);
      ctx.commit(() => openDiskImage(name, bytes));
      const { parseError } = useDiskConverterStore.getState();
      if (parseError) throw new AgentToolError("invalid-input", `${parseError} The page shows the same error.`);
      return imageInfo();
    },
    disk_get_image: () => {
      const state = useDiskConverterStore.getState();
      return {
        open: state._inputData !== null,
        name: state.inputFileName,
        ...imageInfo(),
        error: state.parseError,
        conversionError: state.convertError,
        formats: DISK_FORMATS.map(({ id, name, extension }) => ({ id, name, extension })),
      };
    },
    disk_convert_image: async ({ to, download }) => {
      const state = useDiskConverterStore.getState();
      if (!state._inputData) throw new AgentToolError("conflict", "No disk image is open; open one with disk_open_file first.");
      if (!state.inputFormatId) throw new AgentToolError("conflict", `The open file is not a disk image: ${state.parseError ?? "its format was not recognized."}`);
      if (to === state.inputFormatId) {
        throw new AgentToolError("conflict", `The image is already ${state.inputFormatName}; convert it to ${imageInfo().convertsTo.join(" or ")}.`);
      }
      // A format the disk cannot be written in: the page's button for it is disabled, with this beside it.
      const report = state.conversions[to];
      if (report?.refused) throw new AgentToolError("conflict", `${report.refused} Convert it to ${imageInfo().convertsTo.join(" or ") || "no other format: none here holds it"}.`);
      const converted = convertOpenImage(to);
      if (!converted) throw new AgentToolError("failed", useDiskConverterStore.getState().convertError ?? "The conversion failed.");
      return { ...(await fileOutput(converted.bytes, { name: converted.fileName, download })), losses: report?.losses ?? [] };
    },
    disk_clear_image: () => {
      useDiskConverterStore.getState().reset();
      return { open: false };
    },
  });
}
