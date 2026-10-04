/**
 * The Assembly Converter page's agent tools.
 *
 * The page's state is a zustand store, so every binding reads it with
 * `getState()` and calls its actions, as the page's controls do. A call
 * checks that the two CPUs can convert before it changes anything.
 *
 * @module tools/ide/views/assembly-converter/useAssemblyConverterAgentTools
 */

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
    output: pageText(state.outputSource, paging),
  };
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
    asmconv_convert: ({ source, from, to, offset, limit }) => {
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
    asmconv_get_text: ({ which, offset, limit }) => {
      const state = useConverterStore.getState();
      return { ...pageText(which === "source" ? state.inputSource : state.outputSource, { offset, limit }), warnings: state.errors };
    },
    asmconv_load_example: ({ name }) => {
      const example = CONVERTER_EXAMPLES.find((candidate) => candidate.label === name);
      if (!example) throw new AgentToolError("not-found", `No example named "${name}".`);
      const { toCpu } = useConverterStore.getState();
      loadConverterExample(example);
      // Keep a target the example can convert to.
      if (!isCrossCpuSupported(example.fromCpu, toCpu)) useConverterStore.getState().setToCpu(example.fromCpu);
      useConverterStore.getState().doConvert();
      return converted({});
    },
    asmconv_swap: ({ offset, limit }) => {
      useConverterStore.getState().swapDirection();
      useConverterStore.getState().doConvert();
      return converted({ offset, limit });
    },
  });
}
