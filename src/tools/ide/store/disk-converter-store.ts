import { create } from "zustand";
import type { DiskInfo } from "@/tools/ide/lib/disk-converter/types";
import type { ConversionReport } from "@/tools/ide/lib/disk-converter/convert";

interface DiskConverterState {
  // Input
  inputFileName: string | null;
  inputFileSize: number;
  inputFormatId: string | null;
  inputFormatName: string | null;
  inputDiskInfo: DiskInfo | null;
  /** What converting the open image to each other format would lose, by format id. Empty when none is open. */
  conversions: Record<string, ConversionReport>;
  parseError: string | null;
  /** Why the last conversion of the open image failed. A conversion's own: the image is still open, and still shown. */
  convertError: string | null;

  // Raw data (non-reactive)
  _inputData: Uint8Array | null;

  // Actions
  loadFile: (name: string, data: Uint8Array) => void;
  reset: () => void;
  setParseError: (err: string | null) => void;
  setConvertError: (err: string | null) => void;
  setInputFormat: (id: string, name: string, info: DiskInfo, conversions: Record<string, ConversionReport>) => void;
}

export const useDiskConverterStore = create<DiskConverterState>((set) => ({
  inputFileName: null,
  inputFileSize: 0,
  inputFormatId: null,
  inputFormatName: null,
  inputDiskInfo: null,
  conversions: {},
  parseError: null,
  convertError: null,
  _inputData: null,

  loadFile: (name, data) =>
    set({
      inputFileName: name,
      inputFileSize: data.length,
      inputFormatId: null,
      inputFormatName: null,
      inputDiskInfo: null,
      conversions: {},
      parseError: null,
      convertError: null,
      _inputData: data,
    }),

  reset: () =>
    set({
      inputFileName: null,
      inputFileSize: 0,
      inputFormatId: null,
      inputFormatName: null,
      inputDiskInfo: null,
      conversions: {},
      parseError: null,
      convertError: null,
      _inputData: null,
    }),

  setParseError: (err) => set({ parseError: err }),
  setConvertError: (err) => set({ convertError: err }),

  setInputFormat: (id, name, info, conversions) =>
    set({ inputFormatId: id, inputFormatName: name, inputDiskInfo: info, conversions }),
}));
