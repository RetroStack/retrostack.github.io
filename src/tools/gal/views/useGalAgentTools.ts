/**
 * The GAL Assembler page's agent tools, bound to its state.
 *
 * Every tool works on the source the page holds and the compile of it.
 * Writing the source compiles at once rather than after the editor's
 * debounce, so a call returns the result of the source it wrote.
 *
 * @module tools/gal/views/useGalAgentTools
 */

import { useRef, type RefObject } from "react";
import { useAgentTools, type AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import { pageText, readFileArgument, textOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { quoteName } from "@/core/agent/lib/confirmText";
import type { InternalsZoomHandle } from "@/tools/gal/components/chip-internals/ChipInternalsViewer";
import { compiled as compiledDesign, compileSummary, describeOutput } from "@/tools/gal/lib/agent/output";
import { GAL_SPECS } from "@/tools/gal/lib/agent/specs";
import type { CompilationResult, CompileResult } from "@/tools/gal/lib/compiler/types";
import { getExampleByName, isOwnDesign } from "@/tools/gal/lib/examples";
import { jedecFileName, pldFileName } from "@/tools/gal/lib/files";
import { jedecOutput } from "@/tools/gal/lib/jedecOutput";
import type { GalOutputTab } from "@/tools/gal/lib/outputTabs";
import { useLatest } from "@/core/hooks/useLatest";

export interface GalAgentState {
  source: string;
  setSource(source: string): void;
  result: CompilationResult | null;
  isCompiling: boolean;
  /** Compile the current source now, skipping the debounce. */
  compile(): void;
  outputTab: GalOutputTab;
  setOutputTab(tab: GalOutputTab): void;
  internalsZoom: RefObject<InternalsZoomHandle | null>;
  /** Whether the JEDEC tab's Security fuse switch is on. */
  securityFuse: boolean;
}

export function useGalAgentTools(state: GalAgentState): void {
  const latest = useLatest(state);

  /** The compile of the current source, compiling now if the debounce has not yet. */
  const current = (ctx: AgentBindingContext): CompilationResult => {
    if (latest.current.isCompiling || !latest.current.result) ctx.commit(() => latest.current.compile());
    const { result } = latest.current;
    if (!result) throw new AgentToolError("failed", "The compiler produced no result.");
    return result;
  };

  const compiled = (ctx: AgentBindingContext): CompileResult => compiledDesign(current(ctx));

  /** What an agent's call last put in the editor: still its own to replace until the user changes it. */
  const agentWrote = useRef<string | null>(null);

  const replaceSource = (text: string, ctx: AgentBindingContext) => {
    // The text is the agent's own only where it replaced something, which
    // the user was asked about if it was theirs. Writing a design back
    // unchanged asks nothing, and so leaves it whose it was.
    const replaces = text !== latest.current.source;
    ctx.commit(() => latest.current.setSource(text));
    if (replaces) agentWrote.current = text;
    return compileSummary(current(ctx));
  };

  /**
   * Whether replacing the source would lose a design somebody wrote. The
   * page keeps one copy of the source, so nothing is lost only when that
   * copy can be had again: it is empty, an example, or the agent's own text.
   */
  const designWouldBeLost = (next?: string): boolean => {
    const { source } = latest.current;
    if (source === next || source === agentWrote.current) return false;
    return isOwnDesign(source);
  };

  useAgentTools(GAL_SPECS, {
    gal_get_source: ({ offset, limit }) => pageText(latest.current.source, { offset, limit }),
    gal_set_source: {
      run: ({ text }, ctx) => replaceSource(text, ctx),
      needsConfirm: ({ text }) => designWouldBeLost(text),
    },
    gal_open_file: {
      run: async ({ file }, ctx) => {
        const { name, bytes } = await readFileArgument(file);
        return { name, ...replaceSource(new TextDecoder().decode(bytes), ctx) };
      },
      needsConfirm: () => designWouldBeLost(),
    },
    gal_load_example: {
      run: ({ name }, ctx) => {
        const example = getExampleByName(name);
        if (!example) throw new AgentToolError("not-found", `No example named ${quoteName(name)}.`);
        return replaceSource(example.code, ctx);
      },
      needsConfirm: ({ name }) => designWouldBeLost(getExampleByName(name)?.code),
    },
    gal_get_output: ({ part, fuse, offset, limit }, ctx) => describeOutput(current(ctx), part, { fuse, offset, limit, securityFuse: latest.current.securityFuse }),
    gal_export_source: ({ download, offset, limit }, ctx) => {
      // Named as Save .pld names it: after the device, where the source compiles to one.
      const result = current(ctx);
      return textOutput(latest.current.source, { name: pldFileName(result.success ? result.galType : undefined), type: "text/plain", download, offset, limit });
    },
    gal_export_jedec: ({ securityFuse, download, offset, limit }, ctx) => {
      const result = compiled(ctx);
      // Left out, the file is the one the JEDEC tab shows and its Download gives.
      const fused = securityFuse ?? latest.current.securityFuse;
      const { text } = jedecOutput(result, fused);
      return { securityFuse: fused, ...textOutput(text, { name: jedecFileName(result.galType), type: "text/plain", download, offset, limit }) };
    },
    gal_set_view: async ({ tab, zoom }, ctx) => {
      if (zoom && tab && tab !== "internals") {
        throw new AgentToolError("invalid-input", 'Zoom applies to the internals view; leave out tab or set it to "internals".');
      }
      const target = zoom ? "internals" : tab;
      if (target) ctx.commit(() => latest.current.setOutputTab(target));
      if (zoom) {
        // The internals view only renders for a compiled source.
        compiled(ctx);
        await ctx.waitFor(() => latest.current.internalsZoom.current?.ready === true, { what: "the internals view to open" });
        const handle = latest.current.internalsZoom.current as InternalsZoomHandle;
        ctx.commit(() => {
          if (zoom === "in") handle.zoomIn();
          else if (zoom === "out") handle.zoomOut();
          else if (zoom === "reset") handle.reset();
          else handle.fit();
        });
      }
      return { tab: latest.current.outputTab, zoom: latest.current.internalsZoom.current?.scale ?? null };
    },
  });
}
