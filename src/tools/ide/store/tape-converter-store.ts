import { create } from "zustand";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { ConversionResult } from "@/tools/ide/lib/tape-converter/types";
import {
  decodedFile,
  detectAndParse,
  transitionsToWav,
  transitionsToCsw,
  decodeTape,
  reEncode,
  getImpliedEncoding,
  heldData,
  estimateDuration,
  ensureFormatsRegistered,
} from "@/tools/ide/lib/tape-converter/convert";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { detectAndDetokenize } from "@/tools/ide/lib/tape-converter/basic-detokenizers";
import { downloadBytes } from "@/core/lib/downloadFile";
import { readFileBytes } from "@/tools/ide/lib/read-file";
import { errorMessage } from "@/core/lib/errors";

interface TapeConverterState {
  // Input
  inputFileName: string | null;
  inputFileSize: number;
  formatId: string | null;
  formatName: string | null;
  parseError: string | null;
  /** What the reader left out of the open tape, or could not act on: the tape is as shown without it. */
  parseWarnings: string[];
  transitionCount: number;
  estimatedDurationSec: number;
  parsedClockHz: number;

  // Tier 2 source decoding
  sourceEncodingId: string | null;
  decodedBytes: Uint8Array | null;
  decodeError: string | null;
  /** What the tape's own checks say of what was decoded: a checksum that fails, bytes that fail their parity, records mended from a second copy. */
  decodeProblems: string[];

  // Content tab
  activeTab: "waveform" | "hex" | "basic";

  // BASIC
  basicListing: string | null;
  basicVariant: string | null;

  // Conversion. The cache holds size and filename only — a WAV of a long tape is tens of
  // megabytes, so bytes are regenerated when a download is requested.
  convertingId: string | null;
  conversionCache: Map<string, ConversionResult>;
  conversionErrors: Map<string, string>;

  // Non-reactive refs (large data)
  _transitions: Transition[] | null;
  _inputData: Uint8Array | null;

  // Actions
  loadFile: (file: File) => void;
  /** Parse a tape from its bytes: what `loadFile` does once the file is read. */
  openTape: (name: string, data: Uint8Array) => void;
  setSourceEncoding: (id: string | null) => void;
  setActiveTab: (tab: "waveform" | "hex" | "basic") => void;
  runConversion: (key: string) => void;
  /** Convert, giving the page a moment to say so first, and hand back the file: its bytes are kept nowhere. */
  convertToFile: (key: string) => Promise<{ bytes: Uint8Array; filename: string } | { error: string }>;
  /** What a conversion button does: `convertToFile`, and the file downloaded. */
  convertAndDownload: (key: string) => Promise<void>;
  convertAll: () => Promise<void>;
  reset: () => void;
}

/** Inputs a conversion needs, as a snapshot so the builder is pure and testable. */
export type ConversionInputs = Pick<
  TapeConverterState,
  "inputFileName" | "parsedClockHz" | "_transitions" | "decodedBytes"
>;

/**
 * Render the bytes for a conversion key: `direct-<wav|csw>` re-samples the source
 * transitions; `re-<adapterId>-<wav|csw>` re-encodes the decoded bytes with another system's
 * encoding; `raw-<adapterId>` is the decoded bytes themselves. Pure, synchronous and free
 * of side effects.
 */
export function buildConversion(
  state: ConversionInputs,
  key: string,
): { bytes: Uint8Array; filename: string } | { error: string } {
  const baseName = state.inputFileName?.replace(/\.[^.]+$/, "") ?? "tape";
  const render = (transitions: Transition[], clockHz: number, format: "wav" | "csw") =>
    format === "wav" ? transitionsToWav(transitions, clockHz) : transitionsToCsw(transitions, clockHz);

  const direct = key.match(/^direct-(wav|csw)$/);
  if (direct) {
    if (!state._transitions) return { error: "No tape loaded" };
    const format = direct[1] as "wav" | "csw";
    return { bytes: render(state._transitions, state.parsedClockHz, format), filename: `${baseName}.${format}` };
  }

  const re = key.match(/^re-(.+)-(wav|csw)$/);
  if (re) {
    if (!state.decodedBytes) return { error: "No decoded data to re-encode" };
    const [, targetId, format] = re as [string, string, "wav" | "csw"];
    const reResult = reEncode(state.decodedBytes, targetId);
    if ("error" in reResult) return reResult;
    return {
      bytes: render(reResult.transitions, reResult.clockHz, format),
      filename: `${baseName}_${targetId}.${format}`,
    };
  }

  // `raw-<encoding>`: what the tape decoded to with that encoding, as a file.
  const raw = key.match(/^raw-(.+)$/);
  if (raw) {
    // Bytes, and not an empty array of them, which is what a tape that decoded to nothing has.
    if (!state.decodedBytes?.length) return { error: "No decoded data to save" };
    const file = decodedFile(state.decodedBytes, raw[1]!);
    return { bytes: file.bytes, filename: `${baseName}.${file.extension}` };
  }

  return { error: `Unknown conversion: ${key}` };
}

/** Let the browser paint between conversions; each one can take hundreds of milliseconds. */
const yieldToEventLoop = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export const useTapeConverterStore = create<TapeConverterState>((set, get) => ({
  inputFileName: null,
  inputFileSize: 0,
  formatId: null,
  formatName: null,
  parseError: null,
  parseWarnings: [],
  transitionCount: 0,
  estimatedDurationSec: 0,
  parsedClockHz: 0,
  sourceEncodingId: null,
  decodedBytes: null,
  decodeError: null,
  decodeProblems: [],
  activeTab: "waveform",
  basicListing: null,
  basicVariant: null,
  convertingId: null,
  conversionCache: new Map(),
  conversionErrors: new Map(),
  _transitions: null,
  _inputData: null,

  /** Run one conversion under the `convertingId` marker, recording its outcome. */
  runConversion(key: string): void {
    const state = get();
    if (state.conversionCache.has(key) || state.conversionErrors.has(key)) return;
    set({ convertingId: key });
    try {
      const result = buildConversion(state, key);
      if ("error" in result) {
        set({ conversionErrors: new Map(get().conversionErrors).set(key, result.error) });
        return;
      }
      const cache = new Map(get().conversionCache);
      cache.set(key, { filename: result.filename, size: result.bytes.length });
      set({ conversionCache: cache });
    } catch (e) {
      const message = errorMessage(e);
      set({ conversionErrors: new Map(get().conversionErrors).set(key, message) });
    } finally {
      set({ convertingId: null });
    }
  },

  loadFile: (file: File) => {
    readFileBytes(file).then((data) => get().openTape(file.name, data), (e: Error) => {
      // The read itself failed: the file's name and the reason are all there is to show.
      get().reset();
      set({ inputFileName: file.name, parseError: e.message });
    });
  },

  openTape: (name: string, data: Uint8Array) => {
    ensureFormatsRegistered();
    const result = detectAndParse(data, name);

    if ("error" in result) {
      set({
        inputFileName: name,
        inputFileSize: data.length,
        formatId: null,
        formatName: null,
        parseError: result.error,
        parseWarnings: [],
        transitionCount: 0,
        estimatedDurationSec: 0,
        parsedClockHz: 0,
        sourceEncodingId: null,
        decodedBytes: null,
        decodeError: null,
        decodeProblems: [],
        basicListing: null,
        basicVariant: null,
        conversionCache: new Map(),
        conversionErrors: new Map(),
        _transitions: null,
        _inputData: data,
        activeTab: "waveform",
      });
      return;
    }

    const implied = getImpliedEncoding(result.formatId);
    // A file that is its data shows it with no encoding: a data pack opened with a waveform and no bytes.
    let decoded: Uint8Array | null = heldData(result.formatId, data);
    let decError: string | null = null;
    let problems: string[] = [];

    if (implied) {
      const decResult = decodeTape(result.transitions, implied, result.clockHz);
      if ("error" in decResult) decError = decResult.error;
      else ({ bytes: decoded, problems } = decResult);
    }

    let basicListing: string | null = null;
    let basicVariant: string | null = null;
    // What an encoding read is looked through for a program. A whole volume is not: no lister here is its machine's.
    if (implied && decoded && decoded.length > 0) {
      const basicResult = detectAndDetokenize(decoded, implied);
      if (basicResult) {
        basicListing = basicResult.listing;
        basicVariant = basicResult.name;
      }
    }

    set({
      inputFileName: name,
      inputFileSize: data.length,
      formatId: result.formatId,
      formatName: result.formatName,
      parseError: null,
      parseWarnings: result.warnings,
      transitionCount: result.transitions.length,
      estimatedDurationSec: estimateDuration(result.transitions, result.clockHz),
      parsedClockHz: result.clockHz,
      sourceEncodingId: implied,
      decodedBytes: decoded,
      decodeError: decError,
      decodeProblems: problems,
      basicListing,
      basicVariant,
      conversionCache: new Map(),
      conversionErrors: new Map(),
      _transitions: result.transitions,
      _inputData: data,
      activeTab: "waveform",
    });
  },

  setSourceEncoding: (id: string | null) => {
    const state = get();
    if (!state._transitions) return;

    let decoded: Uint8Array | null = id ? null : heldData(state.formatId, state._inputData);
    let decError: string | null = null;
    let problems: string[] = [];

    if (id) {
      const result = decodeTape(state._transitions, id, state.parsedClockHz);
      if ("error" in result) decError = result.error;
      else ({ bytes: decoded, problems } = result);
    }

    let basicListing: string | null = null;
    let basicVariant: string | null = null;
    if (id && decoded && decoded.length > 0) {
      const basicResult = detectAndDetokenize(decoded, id);
      if (basicResult) {
        basicListing = basicResult.listing;
        basicVariant = basicResult.name;
      }
    }

    set({
      sourceEncodingId: id,
      decodedBytes: decoded,
      decodeError: decError,
      decodeProblems: problems,
      basicListing,
      basicVariant,
      conversionCache: new Map(), // Clear cache on encoding change
      conversionErrors: new Map(),
    });
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  /*
   * The mark is set and the page given a moment to paint it before the work,
   * which can take hundreds of milliseconds: set and cleared around the work
   * with no pause between, a button never read "Converting...". The file is
   * built once. A button used to convert for the size, and then convert again
   * a tick later for the bytes to download.
   */
  convertToFile: async (key) => {
    const state = get();
    // What this run is for. Another tape opened while it waits is not converted in its place.
    const tape = state._transitions;
    const decoded = state.decodedBytes;
    set({ convertingId: key });
    await yieldToEventLoop();
    const taken = { error: "The tape was replaced before it was converted." };
    try {
      if (get()._transitions !== tape || get().decodedBytes !== decoded) return taken;
      const result = buildConversion(get(), key);
      if ("error" in result) {
        set({ conversionErrors: new Map(get().conversionErrors).set(key, result.error) });
        return result;
      }
      // A failure noted for an earlier try is taken back with this one's success.
      const errors = new Map(get().conversionErrors);
      errors.delete(key);
      set({ conversionCache: new Map(get().conversionCache).set(key, { filename: result.filename, size: result.bytes.length }), conversionErrors: errors });
      return result;
    } catch (e) {
      const error = errorMessage(e);
      set({ conversionErrors: new Map(get().conversionErrors).set(key, error) });
      return { error };
    } finally {
      // The mark is this run's to take back only if nothing has taken it since.
      if (get().convertingId === key) set({ convertingId: null });
    }
  },

  convertAndDownload: async (key) => {
    const file = await get().convertToFile(key);
    if ("bytes" in file) downloadBytes(file.bytes, file.filename);
  },

  convertAll: async () => {
    // The tape this run is for. It used to look only for there being one: with
    // another tape opened mid-run it went on, against that one.
    const tape = get()._transitions;
    if (!tape) return;
    const keys = ["direct-wav", "direct-csw"];
    // Bytes, and not an empty array of them, which is what a tape that decoded to nothing has.
    if (get().decodedBytes?.length) {
      for (const adapter of encodingAdapters) keys.push(`re-${adapter.id}-wav`, `re-${adapter.id}-csw`);
    }
    for (const key of keys) {
      if (get().conversionCache.has(key) || get().conversionErrors.has(key)) continue;
      // Marked as the one in hand before the pause, so the page paints it:
      // set and cleared around the work with no pause between, it never showed.
      set({ convertingId: key });
      await yieldToEventLoop();
      if (get()._transitions !== tape) {
        // The tape was replaced or cleared while this waited. Stop, and take the mark back if it is still this run's.
        if (get().convertingId === key) set({ convertingId: null });
        return;
      }
      get().runConversion(key);
    }
  },

  reset: () => {
    set({
      inputFileName: null,
      inputFileSize: 0,
      formatId: null,
      formatName: null,
      parseError: null,
      parseWarnings: [],
      transitionCount: 0,
      estimatedDurationSec: 0,
      parsedClockHz: 0,
      sourceEncodingId: null,
      decodedBytes: null,
      decodeError: null,
      decodeProblems: [],
      activeTab: "waveform",
      basicListing: null,
      basicVariant: null,
      convertingId: null,
      conversionCache: new Map(),
      conversionErrors: new Map(),
      _transitions: null,
      _inputData: null,
    });
  },
}));
