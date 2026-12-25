/**
 * Zustand store for the Assembly Syntax Converter page.
 */

import { create } from "zustand";
import type { SyntaxVariant, CpuType } from "@/tools/ide/lib/types/assembler";
import { convert, getAvailableVariants } from "@/tools/ide/lib/core/converter/converter";
import { detectSyntax } from "@/tools/ide/lib/core/assembler/syntax/detect";

export interface ConverterState {
  inputSource: string;
  outputSource: string;
  fromCpu: string;
  toCpu: string;
  fromVariant: SyntaxVariant;
  toVariant: SyntaxVariant;
  autoDetectedVariant: SyntaxVariant | null;
  autoDetectedCpu: CpuType | null;
  autoDetectConfidence: number;
  /** Why nothing was converted, when nothing was. */
  error: string | null;
  /** What the conversion left unconverted or changed, by line: its warnings. */
  errors: string[];
  nodeCount: number;

  setInputSource: (source: string) => void;
  setFromCpu: (cpu: string) => void;
  setToCpu: (cpu: string) => void;
  setFromVariant: (variant: SyntaxVariant) => void;
  setToVariant: (variant: SyntaxVariant) => void;
  doConvert: () => void;
  autoDetect: () => void;
  swapDirection: () => void;
}

export const useConverterStore = create<ConverterState>((set, get) => ({
  inputSource: "",
  outputSource: "",
  fromCpu: "z80",
  toCpu: "z80",
  fromVariant: "z80-zilog",
  toVariant: "z80-modern",
  autoDetectedVariant: null,
  autoDetectedCpu: null,
  autoDetectConfidence: 0,
  error: null,
  errors: [],
  nodeCount: 0,

  setInputSource: (source: string) => {
    set({ inputSource: source });
  },

  setFromCpu: (cpu: string) => {
    const variants = getAvailableVariants();
    const cpuEntry = variants.find(v => v.cpu === cpu);
    if (cpuEntry && cpuEntry.variants.length > 0) {
      set({ fromCpu: cpu, fromVariant: cpuEntry.variants[0].variant });
    } else {
      set({ fromCpu: cpu });
    }
  },

  setToCpu: (cpu: string) => {
    const variants = getAvailableVariants();
    const cpuEntry = variants.find(v => v.cpu === cpu);
    if (cpuEntry && cpuEntry.variants.length > 0) {
      set({ toCpu: cpu, toVariant: cpuEntry.variants[0].variant });
    } else {
      set({ toCpu: cpu });
    }
  },

  setFromVariant: (variant: SyntaxVariant) => {
    set({ fromVariant: variant });
  },

  setToVariant: (variant: SyntaxVariant) => {
    set({ toVariant: variant });
  },

  doConvert: () => {
    const { inputSource, fromVariant, toVariant } = get();
    if (!inputSource.trim()) {
      set({ outputSource: "", error: null, errors: [], nodeCount: 0 });
      return;
    }
    const result = convert({ source: inputSource, fromVariant, toVariant });
    set({
      outputSource: result.output,
      error: result.error ?? null,
      errors: result.errors,
      nodeCount: result.nodeCount,
    });
  },

  autoDetect: () => {
    const { inputSource } = get();
    if (!inputSource.trim()) {
      set({ autoDetectedVariant: null, autoDetectedCpu: null, autoDetectConfidence: 0 });
      return;
    }
    const result = detectSyntax(inputSource);
    set({
      autoDetectedVariant: result.variant,
      autoDetectedCpu: result.cpu,
      autoDetectConfidence: result.confidence,
      fromVariant: result.variant,
      fromCpu: result.cpu,
    });
  },

  swapDirection: () => {
    const { fromCpu, toCpu, fromVariant, toVariant, inputSource, outputSource } = get();
    set({
      fromCpu: toCpu,
      toCpu: fromCpu,
      fromVariant: toVariant,
      toVariant: fromVariant,
      inputSource: outputSource,
      outputSource: inputSource,
    });
  },
}));
