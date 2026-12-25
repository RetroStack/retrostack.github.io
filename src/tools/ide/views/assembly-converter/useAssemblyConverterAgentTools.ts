/**
 * The Assembly Converter page's agent tools.
 *
 * The page's state is a zustand store, so every binding reads it with
 * `getState()` and calls its actions, as the page's controls do. A call
 * checks that the two CPUs can convert before it changes anything.
 *
 * @module tools/ide/views/assembly-converter/useAssemblyConverterAgentTools
 */

import { quoteName } from "@/core/agent/lib/confirmText";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { pageText } from "@/core/agent/lib/files";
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
function typedSourceWouldBeLost(next: string): boolean {
  const current = useConverterStore.getState().inputSource;
  if (current.trim() === "" || current === next) return false;
  return !CONVERTER_EXAMPLES.some((example) => example.code === current);
}

export function useAssemblyConverterAgentTools(): void {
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
      run: ({ source, from, to, offset, limit }) => {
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
      },
      needsConfirm: ({ source }) => source !== undefined && typedSourceWouldBeLost(source),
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
