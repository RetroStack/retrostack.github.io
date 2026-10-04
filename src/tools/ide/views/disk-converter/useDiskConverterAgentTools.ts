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

/** The open image's format and geometry, and the formats it converts to, as the info panel shows them. */
function imageInfo() {
  const state = useDiskConverterStore.getState();
  return {
    size: state.inputFileSize,
    format: state.inputFormatId ? { id: state.inputFormatId, name: state.inputFormatName } : null,
    geometry: state.inputDiskInfo,
    convertsTo: state.inputFormatId ? DISK_FORMATS.filter((format) => format.id !== state.inputFormatId).map((format) => format.id) : [],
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
        formats: DISK_FORMATS.map(({ id, name, extension }) => ({ id, name, extension })),
      };
    },
    disk_convert_image: async ({ to, download }) => {
      const state = useDiskConverterStore.getState();
      if (!state._inputData) throw new AgentToolError("conflict", "No disk image is open; open one with disk_open_file first.");
      if (!state.inputFormatId) throw new AgentToolError("conflict", `The open file is not a disk image: ${state.parseError ?? "its format was not recognised."}`);
      if (to === state.inputFormatId) {
        throw new AgentToolError("conflict", `The image is already ${state.inputFormatName}; convert it to ${imageInfo().convertsTo.join(" or ")}.`);
      }
      const converted = convertOpenImage(to);
      if (!converted) throw new AgentToolError("failed", useDiskConverterStore.getState().parseError ?? "The conversion failed.");
      return fileOutput(converted.bytes, { name: converted.fileName, download });
    },
    disk_clear_image: () => {
      useDiskConverterStore.getState().reset();
      return { open: false };
    },
  });
}
