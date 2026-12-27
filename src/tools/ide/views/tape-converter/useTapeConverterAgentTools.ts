/**
 * The Tape Converter page's agent tools.
 *
 * The page's state is a zustand store, so every binding reads it with
 * `getState()` and calls what the drop zone, the encoding dropdown, the tabs
 * and the conversion buttons call.
 *
 * @module tools/ide/views/tape-converter/useTapeConverterAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, pageText, readFileArgument } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { NO_ENCODING, TAPE_SPECS } from "@/tools/ide/lib/agent/tape/specs";
import { INPUT_FORMATS, OUTPUT_FORMATS, REFERENCE_CLOCKS } from "@/tools/ide/lib/tape-converter/constants";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { hexDumpText } from "@/tools/ide/lib/tape-converter/hex-dump";
import { buildConversion, useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";

const store = () => useTapeConverterStore.getState();

function noTape(): never {
  throw new AgentToolError("conflict", "No tape is open; open one with tape_open_file first.");
}

/** The tabs the page offers now: the waveform always, the others once there is something to show. */
function tabs() {
  const state = store();
  return [
    "waveform",
    ...(state.decodedBytes ? ["hex"] : []),
    ...(state.basicListing ? ["basic"] : []),
  ];
}

/** What the Input File panel and the re-encoding panel show. */
function tapeInfo() {
  const state = store();
  return {
    format: state.formatId ? { id: state.formatId, name: state.formatName } : null,
    size: state.inputFileSize,
    durationSeconds: Math.round(state.estimatedDurationSec * 10) / 10,
    transitions: state.transitionCount,
    warnings: state.parseWarnings,
    encoding: state.sourceEncodingId,
    decodedBytes: state.decodedBytes?.length ?? null,
    decodeError: state.decodeError,
    decodeProblems: state.decodeProblems,
    basic: state.basicVariant,
    tabs: state.formatId ? tabs() : [],
    tab: state.activeTab,
  };
}

/** A conversion's key, `direct-wav`, `re-<encoding>-csw` or `raw-<encoding>`, as what it makes. */
function describe(key: string) {
  const re = key.match(/^re-(.+)-(wav|csw)$/);
  if (re) return { to: re[2], encoding: re[1] };
  return { to: key.startsWith("raw-") ? "raw" : key.replace("direct-", ""), encoding: null };
}

/** Every conversion made, with its size, or why it failed: what the buttons' labels and titles show. */
function conversions() {
  const state = store();
  return [
    ...[...state.conversionCache].map(([key, result]) => ({ ...describe(key), name: result.filename, size: result.size })),
    ...[...state.conversionErrors].map(([key, error]) => ({ ...describe(key), error })),
  ];
}

export function useTapeConverterAgentTools(): void {
  useAgentTools(TAPE_SPECS, {
    tape_open_file: async ({ file }, ctx) => {
      const { name, bytes } = await readFileArgument(file);
      // As the drop zone does: clear, then open.
      ctx.commit(() => {
        store().reset();
        store().openTape(name, bytes);
      });
      const { parseError } = store();
      if (parseError) throw new AgentToolError("invalid-input", `${parseError} The page shows the same error.`);
      return tapeInfo();
    },
    tape_get_tape: () => {
      const state = store();
      return { open: state.inputFileName !== null, name: state.inputFileName, ...tapeInfo(), error: state.parseError, conversions: conversions() };
    },
    tape_list_formats: () => ({
      inputs: INPUT_FORMATS,
      encodings: encodingAdapters.map(({ id, name, system, method }) => ({ id, name, system, method })),
      clocks: Object.values(REFERENCE_CLOCKS).map(({ system, clockHz }) => ({ system, clockHz })),
      outputs: Object.entries(OUTPUT_FORMATS).map(([id, description]) => ({ id, description })),
    }),
    tape_set_encoding: ({ encoding }, ctx) => {
      if (!store()._transitions) noTape();
      ctx.commit(() => store().setSourceEncoding(encoding === NO_ENCODING ? null : encoding));
      return tapeInfo();
    },
    tape_get_content: ({ tab, offset, limit }) => {
      const state = store();
      if (!state._transitions) noTape();
      if (tab === "hex") {
        if (!state.decodedBytes) throw new AgentToolError("conflict", "Nothing is decoded; choose the source encoding with tape_set_encoding.");
        return { bytes: state.decodedBytes.length, ...pageText(hexDumpText(state.decodedBytes), { offset, limit }) };
      }
      if (!state.basicListing) throw new AgentToolError("conflict", "The decoded data holds no BASIC program the page recognizes.");
      return { variant: state.basicVariant, ...pageText(state.basicListing, { offset, limit }) };
    },
    tape_set_view: ({ tab }, ctx) => {
      if (!store().formatId) noTape();
      if (!tabs().includes(tab)) throw new AgentToolError("conflict", `The page has no ${tab} tab now; it shows ${tabs().join(", ")}.`);
      ctx.commit(() => store().setActiveTab(tab));
      return { tab };
    },
    tape_convert_tape: async ({ to, encoding, download }) => {
      const state = store();
      if (!state._transitions) noTape();
      if (to === "raw" && encoding) throw new AgentToolError("invalid-input", "raw is the decoded data as it is; leave encoding out, or convert to wav or csw to re-encode it.");
      if ((encoding || to === "raw") && !state.decodedBytes?.length) {
        throw new AgentToolError("conflict", `Nothing is decoded to ${to === "raw" ? "save" : "re-encode"}; choose the source encoding with tape_set_encoding first.`);
      }
      // As the Hex Dump tab's Download does for the decoded data, and the conversion buttons for the rest.
      const key = to === "raw" ? `raw-${state.sourceEncodingId}` : encoding ? `re-${encoding}-${to}` : `direct-${to}`;
      // As the buttons do: convert, recording the size or the failure, then build the file.
      state.runConversion(key);
      const failed = store().conversionErrors.get(key);
      if (failed) throw new AgentToolError("failed", failed);
      const result = buildConversion(store(), key);
      if ("error" in result) throw new AgentToolError("failed", result.error);
      return fileOutput(result.bytes, { name: result.filename, download });
    },
    tape_convert_all: async () => {
      if (!store()._transitions) noTape();
      await store().convertAll();
      return { conversions: conversions() };
    },
  });
}
