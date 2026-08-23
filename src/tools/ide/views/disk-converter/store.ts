import { create } from "zustand";

export interface DiskInfo {
  tracks: number;
  sectorsPerTrack: number;
  totalSectors: number;
  totalBytes: number;
}

interface DiskConverterState {
  // Input
  inputFileName: string | null;
  inputFileSize: number;
  inputFormatId: string | null;
  inputFormatName: string | null;
  inputDiskInfo: DiskInfo | null;
  parseError: string | null;

  // Raw data (non-reactive)
  _inputData: Uint8Array | null;

  // Actions
  loadFile: (name: string, data: Uint8Array) => void;
  reset: () => void;
  setParseError: (err: string | null) => void;
  setInputFormat: (id: string, name: string, info: DiskInfo) => void;
}

export const useDiskConverterStore = create<DiskConverterState>((set) => ({
  inputFileName: null,
  inputFileSize: 0,
  inputFormatId: null,
  inputFormatName: null,
  inputDiskInfo: null,
  parseError: null,
  _inputData: null,

  loadFile: (name, data) =>
    set({
      inputFileName: name,
      inputFileSize: data.length,
      inputFormatId: null,
      inputFormatName: null,
      inputDiskInfo: null,
      parseError: null,
      _inputData: data,
    }),

  reset: () =>
    set({
      inputFileName: null,
      inputFileSize: 0,
      inputFormatId: null,
      inputFormatName: null,
      inputDiskInfo: null,
      parseError: null,
      _inputData: null,
    }),

  setParseError: (err) => set({ parseError: err }),

  setInputFormat: (id, name, info) =>
    set({ inputFormatId: id, inputFormatName: name, inputDiskInfo: info }),
}));
