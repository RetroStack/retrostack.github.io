/**
 * The Assembly Converter page's agent tools.
 *
 * The page's state is a zustand store, so every binding reads it with
 * `getState()` and calls its actions, as the page's controls do. A call
 * checks that the two CPUs can convert before it changes anything.
 *
 * @module tools/ide/views/assembly-converter/useAssemblyConverterAgentTools
 */

import { useRef } from "react";
import { quoteName } from "@/core/agent/lib/confirmText";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { pageText, readFileArgument, textOutput } from "@/core/agent/lib/files";
import { convertedFileName, downloadConverted } from "@/tools/ide/lib/converter-files";
import { sourceFileText } from "@/tools/ide/lib/source-file";
import { AgentToolError } from "@/core/agent/lib/registry";
import { ASMCONV_SPECS } from "@/tools/ide/lib/agent/asmconv/specs";
import { CONVERTER_EXAMPLES, loadConverterExample } from "@/tools/ide/lib/converter-examples";
import { detectSyntax } from "@/tools/ide/lib/core/assembler/syntax/detect";
import { getAvailableVariants, isCrossCpuSupported } from "@/tools/ide/lib/core/converter/converter";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { useConverterStore } from "@/tools/ide/store/converter-store";

const CPUS = getAvailableVariants();
const CPU_OF = new Map(CPUS.flatMap((cpu) => cpu.variants.map((variant) => [variant.variant as string, cpu.cpu] as const)));

interface Paging {
  offset?: number;
  limit?: number;
}

/** Why the page converted nothing, where it did not: beside the warnings, and not one of them. */
const notConverted = (state: { error: string | null }) => (state.error ? { error: state.error } : {});

/** What the page shows after a conversion. */
function converted(paging: Paging) {
  const state = useConverterStore.getState();
  return {
    from: { cpu: state.fromCpu, syntax: state.fromVariant },
    to: { cpu: state.toCpu, syntax: state.toVariant },
    detected: state.autoDetectedVariant
      ? { syntax: state.autoDetectedVariant, cpu: state.autoDetectedCpu, confidence: Math.round(state.autoDetectConfidence * 100) / 100 }
      : null,
    nodes: state.nodeCount,
    warnings: state.errors,
    ...notConverted(state),
    output: pageText(state.outputSource, paging),
  };
}

/**
 * Whether putting `next` in the source pane would lose text the user typed.
 *
 * The page keeps no history, so what is replaced is gone. An empty pane has
 * nothing to lose, the same text loses nothing, and an example nobody has
 * changed can be loaded again - the IDE's rule for a program that is
 * disposable.
 */
function typedSourceWouldBeLost(next: string | null): boolean {
  const current = useConverterStore.getState().inputSource;
  if (current.trim() === "" || current === next) return false;
  return !CONVERTER_EXAMPLES.some((example) => example.code === current);
}

export function useAssemblyConverterAgentTools(): void {
  /**
   * The file calls the user was asked about, by their input. A file is read
   * between the question and the write, and the pane can come to hold typed
   * text in that time. A call that was not asked looks again before it
   * writes, and one this does not hold is taken as not asked.
   */
  const askedAbout = useRef(new WeakSet<object>());

  useAgentTools(ASMCONV_SPECS, {
    asmconv_list_syntaxes: () => {
      const state = useConverterStore.getState();
      return {
        cpus: CPUS.map((cpu) => ({
          cpu: cpu.cpu,
          name: cpu.cpuName,
          syntaxes: cpu.variants.map((variant) => ({ syntax: variant.variant, label: variant.label })),
          convertsTo: CPUS.filter((target) => isCrossCpuSupported(cpu.cpu, target.cpu)).map((target) => target.cpu),
        })),
        current: { from: state.fromVariant, to: state.toVariant },
      };
    },
    asmconv_convert: {
      run: async (input, ctx) => {
        const { source: given, file, from, to, offset, limit } = input;
        if (given !== undefined && file !== undefined) throw new AgentToolError("invalid-input", "Give the source as source or as file, not both.");
        let source = given;
        if (file !== undefined) {
          const { name, bytes } = await readFileArgument(file);
          const read = sourceFileText(name, bytes);
          if (!read.ok) throw new AgentToolError("invalid-input", read.reason);
          source = read.text;
          // Looked at again, now that the file is read: nothing awaits between this and the write.
          if (!askedAbout.current.has(input) && typedSourceWouldBeLost(source)) {
            throw new AgentToolError("conflict", "The source pane has changed since this call was checked. Call again, and the user is asked first.");
          }
        }
        return ctx.commit(() => {
        const state = useConverterStore.getState();
        const text = source ?? state.inputSource;
        // Work out both sides first, so a refused pair leaves the page untouched.
        const fromCpu = from === "auto" ? (text.trim() ? detectSyntax(text).cpu : state.fromCpu) : from ? CPU_OF.get(from)! : state.fromCpu;
        const toCpu = to ? CPU_OF.get(to)! : state.toCpu;
        if (!isCrossCpuSupported(fromCpu, toCpu)) {
          throw new AgentToolError("conflict", `${fromCpu} source cannot be converted to ${toCpu}; choose a target with "to" (see asmconv_list_syntaxes).`);
        }
        if (source !== undefined) state.setInputSource(source);
        if (from === "auto") useConverterStore.getState().autoDetect();
        else if (from) {
          useConverterStore.getState().setFromCpu(fromCpu);
          useConverterStore.getState().setFromVariant(from as SyntaxVariant);
        }
        if (to) {
          useConverterStore.getState().setToCpu(toCpu);
          useConverterStore.getState().setToVariant(to as SyntaxVariant);
        }
        useConverterStore.getState().doConvert();
        return converted({ offset, limit });
        });
      },
      needsConfirm: (input) => {
        const { source, file } = input;
        if (file === undefined) return source !== undefined && typedSourceWouldBeLost(source);
        // Both is a call that fails, and is not put to the user.
        if (source !== undefined) return false;
        // A file's text is not known until it is read: it is taken to differ from what is there.
        const ask = typedSourceWouldBeLost(null);
        if (ask) askedAbout.current.add(input);
        return ask;
      },
    },
    asmconv_export_output: ({ download, offset, limit }) => {
      const text = useConverterStore.getState().outputSource;
      if (!text) throw new AgentToolError("conflict", "There is no converted output yet; asmconv_convert makes it.");
      // The page's own Download, where the file is to be saved.
      if (download) downloadConverted();
      return { ...textOutput(text, { name: convertedFileName(), offset, limit }), downloaded: download ?? false };
    },
    asmconv_get_text: ({ which, offset, limit }) => {
      const state = useConverterStore.getState();
      return { ...pageText(which === "source" ? state.inputSource : state.outputSource, { offset, limit }), warnings: state.errors, ...notConverted(state) };
    },
    asmconv_load_example: {
      run: ({ name }) => {
        const example = CONVERTER_EXAMPLES.find((candidate) => candidate.label === name);
        if (!example) throw new AgentToolError("not-found", `No example named ${quoteName(name)}.`);
        const { toCpu } = useConverterStore.getState();
        loadConverterExample(example);
        // Keep a target the example can convert to.
        if (!isCrossCpuSupported(example.fromCpu, toCpu)) useConverterStore.getState().setToCpu(example.fromCpu);
        useConverterStore.getState().doConvert();
        return converted({});
      },
      needsConfirm: ({ name }) => {
        const example = CONVERTER_EXAMPLES.find((candidate) => candidate.label === name);
        // No such example: the call fails, without a question first.
        return example !== undefined && typedSourceWouldBeLost(example.code);
      },
    },
    asmconv_swap: {
      run: ({ offset, limit }) => {
        useConverterStore.getState().swapDirection();
        useConverterStore.getState().doConvert();
        return converted({ offset, limit });
      },
      // The output takes the source's place.
      needsConfirm: () => typedSourceWouldBeLost(useConverterStore.getState().outputSource),
    },
  });
}
