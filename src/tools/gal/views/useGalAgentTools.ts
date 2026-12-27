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
import { GAL_SPECS, SAVE_OVER_FILE } from "@/tools/gal/lib/agent/specs";
import type { CompilationResult, CompileResult } from "@/tools/gal/lib/compiler/types";
import { getExampleByName, isOwnDesign } from "@/tools/gal/lib/examples";
import { jedecFileName, pldFileName } from "@/tools/gal/lib/files";
import { jedecOutput } from "@/tools/gal/lib/jedecOutput";
import { JedecParseError } from "@/tools/gal/lib/compiler/jedecParse";
import { assertJedecSize, openJedec, type OpenedJedec } from "@/tools/gal/lib/openedJedec";
import type { GalOutputTab } from "@/tools/gal/lib/outputTabs";
import { useLatest } from "@/core/hooks/useLatest";
import { VfsError } from "@/core/vfs/lib/errors";
import { getFileType } from "@/core/vfs/lib/fileTypes";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { basenameOf, joinPath, matchExtension, nameProblem, normalizePath, parentOf, withExtension } from "@/core/vfs/lib/path";
import { GAL_SOURCE_TYPE_ID } from "@/tools/gal/lib/storage/keys";
import { isGalSource, NotAGalSource, type GalFile } from "@/tools/gal/views/useGalFile";
import type { VfsNode } from "@/core/vfs/lib/types";

const { extensions: GAL_SOURCE_EXTENSIONS, primaryExtension: GAL_SOURCE_EXTENSION } = getFileType(GAL_SOURCE_TYPE_ID)!;

export interface GalAgentState {
  source: string;
  /** Write the source as an edit: a file that is open stays open, and is unsaved. */
  setSource(source: string): void;
  /** Put a new document in the editor, which is no file's: none is open after it. */
  loadDocument(source: string): void;
  /** The file in Files the source belongs to, and what Open and Save there do. */
  file: GalFile;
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

  const replaceSource = (text: string, ctx: AgentBindingContext, as: "edit" | "document" = "document") => {
    // The text is the agent's own only where it replaced something, which
    // the user was asked about if it was theirs. Writing a design back
    // unchanged asks nothing, and so leaves it whose it was.
    const replaces = text !== latest.current.source;
    ctx.commit(() => (as === "edit" ? latest.current.setSource(text) : latest.current.loadDocument(text)));
    if (replaces) agentWrote.current = text;
    return compileSummary(current(ctx));
  };

  /** The file this agent's own save last wrote its own text to: its to write over until somebody else changes it. */
  const agentSaved = useRef<{ id: string; text: string; updatedAt: number } | null>(null);

  /**
   * Whether a save to the open file writes over something that is not the
   * agent's own. Files has no undo and keeps no earlier version, so what the
   * file holds is gone once it is written over. Nothing is lost where the
   * file already holds the source, or holds the agent's own text, which its
   * own save left there. A file that somebody else has changed since is
   * theirs again, and so is one the agent only saved the user's text to.
   */
  const saveWouldOverwrite = (): boolean => {
    const { file, source } = latest.current;
    const { node } = file.document;
    // Nothing to write over: the call is refused for having no file.
    if (!node) return false;
    const held = file.holds();
    if (held.updatedAt !== node.updatedAt) return true;
    if (held.text === source) return false;
    const own = agentSaved.current;
    return !(own !== null && own.id === node.id && own.updatedAt === node.updatedAt && own.text === held.text);
  };

  /** The file in Files the source belongs to, as the bar above the editor shows it. */
  const openFile = () => {
    const { node, isDirty } = latest.current.file.document;
    return node ? { path: node.path, unsaved: isDirty } : null;
  };

  /**
   * Whether replacing the source would lose a design somebody wrote. The
   * page keeps one copy of the source, so nothing is lost only when that
   * copy can be had again: it is empty, an example, or the agent's own text.
   */
  const designWouldBeLost = (next?: string): boolean => {
    const { source, file } = latest.current;
    // What a file in Files holds as it is can be had again from there.
    if (source === next || source === agentWrote.current || file.savedInFile) return false;
    return isOwnDesign(source);
  };

  useAgentTools(GAL_SPECS, {
    gal_get_source: ({ offset, limit }) => ({ ...pageText(latest.current.source, { offset, limit }), file: openFile() }),
    gal_set_source: {
      // An edit: the file that is open stays open, with the change not yet in it.
      run: ({ text }, ctx) => replaceSource(text, ctx, "edit"),
      needsConfirm: ({ text }) => designWouldBeLost(text),
    },
    gal_open_file: {
      run: async ({ file }, ctx) => {
        const inFiles = file.path !== undefined && file.base64 === undefined && file.text === undefined ? (await getFileSystem()).stat(file.path) : null;
        // Only a GAL source is taken as the file to save to. Any other file is read as a source that
        // belongs to none: taken as the open file, a save would write a GAL source into somebody's notes.
        if (inFiles && (inFiles.kind !== "file" || isGalSource(inFiles))) {
          // A GAL source in Files is opened as the bar's Open opens it: read, then taken as the document, so Save writes it back.
          const opened = await latest.current.file.read(inFiles.path).catch((error: unknown) => {
            if (error instanceof NotAGalSource) throw new AgentToolError("invalid-input", error.message);
            throw error;
          });
          ctx.commit(() => latest.current.file.take(opened));
          return { name: file.name ?? opened.node.name, file: opened.node.path, ...compileSummary(current(ctx)) };
        }
        const { name, bytes } = await readFileArgument(file);
        return { name, file: null, ...replaceSource(new TextDecoder().decode(bytes), ctx) };
      },
      needsConfirm: () => designWouldBeLost(),
    },
    gal_save_file: {
      // Asked about where it writes over what a file holds; a new file writes over nothing.
      needsConfirm: ({ path }) => path === undefined && saveWouldOverwrite(),
      confirmation: () => {
        const { node } = latest.current.file.document;
        return node ? { ...SAVE_OVER_FILE, message: `${quoteName(node.path)} in Files is replaced by the source in the editor. Files keeps no earlier version of it.` } : undefined;
      },
      run: async ({ path }) => {
        const { file, source: text } = latest.current;
        const fs = await getFileSystem();
        /**
         * A save is the agent's own to write over later only where the text it wrote is the agent's:
         * what its own call last put in the editor. Saving the user's text, back to its file or to a
         * new one, leaves the file the user's, and the next save over it is asked about.
         */
        const mine = (written: VfsNode) => {
          agentSaved.current = text === agentWrote.current ? { id: written.id, text, updatedAt: written.updatedAt } : null;
          return { path: written.path, name: written.name };
        };
        if (path === undefined) {
          // Save: to the file that is open, where there is one to write.
          const { node } = file.document;
          if (!node) throw new AgentToolError("conflict", "The source has no file in Files yet; give a path to save it under, as Save As does.");
          if (node.locked || node.readOnly) throw new VfsError("LOCKED", `"${node.path}" is locked.`, node.path);
          const written = await file.save(null);
          if (!written) throw new AgentToolError("failed", "The file could not be saved.");
          return mine(written);
        }
        // Save As: a new file, and never over another. The name is checked as the dialog checks it.
        const full = normalizePath(path);
        const folder = parentOf(full);
        if (folder === null) throw new VfsError("INVALID_PATH", "Give the path of a file, not of the root folder.", full);
        const given = basenameOf(full);
        // The name as it is where it ends in an extension a GAL source may have, and with .pld otherwise.
        const name = matchExtension(given, GAL_SOURCE_EXTENSIONS) ? given : withExtension(given, GAL_SOURCE_EXTENSION);
        const problem = nameProblem(name);
        if (problem) throw new VfsError("INVALID_NAME", problem, full);
        if (fs.stat(folder)?.kind !== "folder") throw new VfsError("NOT_FOUND", `There is no folder "${folder}" in Files.`, folder);
        const target = joinPath(folder, name);
        if (fs.stat(target)) throw new VfsError("EXISTS", `"${target}" is already there. Give another name, or open that file and save to it.`, target);
        const written = await file.save({ path: target, folder, name, typeId: GAL_SOURCE_TYPE_ID, overwrites: false });
        if (!written) throw new AgentToolError("failed", "The file could not be saved.");
        return mine(written);
      },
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
