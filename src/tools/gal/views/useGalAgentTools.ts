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
import { JedecParseError } from "@/tools/gal/lib/compiler/jedecParse";
import { assertJedecSize, openJedec, type OpenedJedec } from "@/tools/gal/lib/openedJedec";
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
  /** The .jed file the output tabs show in place of the compile, while one is open. */
  openedJedec: OpenedJedec | null;
  /** Show a .jed file in the output tabs, or go back to the output of the source with null. */
  showJedec(opened: OpenedJedec | null): void;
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

  /** The design the output tabs show: an opened .jed file's, else the compile of the source. */
  const shown = (ctx: AgentBindingContext): CompileResult => latest.current.openedJedec?.design ?? compiled(ctx);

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
    gal_get_output: ({ part, fuse, offset, limit }, ctx) => {
      // What the output tabs show: an opened .jed file's design, else the compile of the source.
      const opened = latest.current.openedJedec;
      return describeOutput(opened ? opened.design : current(ctx), part, { fuse, offset, limit, securityFuse: latest.current.securityFuse, opened: opened ?? undefined });
    },
    gal_export_source: ({ download, offset, limit }, ctx) => {
      // Named as Save .pld names it: after the device, where the source compiles to one.
      const result = current(ctx);
      return textOutput(latest.current.source, { name: pldFileName(result.success ? result.galType : undefined), type: "text/plain", download, offset, limit });
    },
    gal_export_jedec: ({ securityFuse, download, offset, limit }, ctx) => {
      const opened = latest.current.openedJedec;
      if (opened) {
        // The JEDEC tab shows the file as it is, and its Download gives that.
        if (securityFuse !== undefined && securityFuse !== opened.securityFuse) {
          throw new AgentToolError(
            "conflict",
            'A .jed file is open and is exported as it is. Go back to the source with gal_set_view, jedecFile "close", to export the compiled design with the fuse as asked.',
          );
        }
        const name = jedecFileName(opened.design.galType);
        return { securityFuse: opened.securityFuse, ...textOutput(opened.design.jedecText, { name, type: "text/plain", download, offset, limit }) };
      }
      const result = compiled(ctx);
      // Left out, the file is the one the JEDEC tab shows and its Download gives.
      const fused = securityFuse ?? latest.current.securityFuse;
      const { text } = jedecOutput(result, fused);
      return { securityFuse: fused, ...textOutput(text, { name: jedecFileName(result.galType), type: "text/plain", download, offset, limit }) };
    },
    gal_open_jedec: async ({ file }, ctx) => {
      const { name, bytes } = await readFileArgument(file);
      let opened: OpenedJedec;
      try {
        assertJedecSize(bytes.length);
        opened = openJedec(name, new TextDecoder().decode(bytes));
      } catch (error) {
        // The file is the caller's: what is wrong with it is said as the page's own toast says it.
        if (error instanceof JedecParseError) throw new AgentToolError("invalid-input", error.message);
        throw error;
      }
      ctx.commit(() => latest.current.showJedec(opened));
      return describeOutput(opened.design, "summary", { opened });
    },
    gal_set_view: async ({ tab, zoom, jedecFile }, ctx) => {
      if (zoom && tab && tab !== "internals") {
        throw new AgentToolError("invalid-input", 'Zoom applies to the internals view; leave out tab or set it to "internals".');
      }
      if (jedecFile === "close") ctx.commit(() => latest.current.showJedec(null));
      const target = zoom ? "internals" : tab;
      if (target) ctx.commit(() => latest.current.setOutputTab(target));
      if (zoom) {
        // The internals view only renders for a design: a file's, or a source that compiles.
        shown(ctx);
        await ctx.waitFor(() => latest.current.internalsZoom.current?.ready === true, { what: "the internals view to open" });
        const handle = latest.current.internalsZoom.current as InternalsZoomHandle;
        ctx.commit(() => {
          if (zoom === "in") handle.zoomIn();
          else if (zoom === "out") handle.zoomOut();
          else if (zoom === "reset") handle.reset();
          else handle.fit();
        });
      }
      return { tab: latest.current.outputTab, zoom: latest.current.internalsZoom.current?.scale ?? null, showing: latest.current.openedJedec ? "file" : "source" };
    },
  });
}
