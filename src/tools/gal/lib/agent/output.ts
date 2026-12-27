/**
 * The compiler's output, as an agent reads it.
 *
 * Everything the output tabs show, from the same library code they use: the
 * JEDEC text, the pin table, the OLMCs with their traced equations, the
 * product terms of the fuse matrix and the details of any one fuse.
 *
 * @module tools/gal/lib/agent/output
 */

import { jedecOutput } from "@/tools/gal/lib/jedecOutput";
import { AgentToolError } from "@/core/agent/lib/registry";
import { formatCount } from "@/core/lib/utils/formatting";
import { pageText, type TextPage } from "@/core/agent/lib/files";
import { fuseCellInfo, productTermInfos } from "@/tools/gal/lib/chip-internals/fuseDetails";
import { formatOLMCEquation, traceActivePaths, tracePseudoTerms } from "@/tools/gal/lib/chip-internals/fusePathTracer";
import { getInputColumns, getOLMCDisplayInfos, getPseudoTermInfos } from "@/tools/gal/lib/chip-internals/layoutCalculator";
import { getChipConfig } from "@/tools/gal/lib/compiler/constants";
import type { CompilationResult, CompileResult } from "@/tools/gal/lib/compiler/types";
import type { OpenedJedec } from "@/tools/gal/lib/openedJedec";

export const GAL_OUTPUT_PARTS = ["summary", "jedec", "pins", "olmcs", "terms", "fuse"] as const;
export type GalOutputPart = (typeof GAL_OUTPUT_PARTS)[number];

const hex4 = (value: number) => value.toString(16).toUpperCase().padStart(4, "0");

export type GalCompileSummary =
  | {
      success: true;
      galType: string;
      mode: string | null;
      fuseChecksum: string;
      fileChecksum: string;
      outputs: number;
    }
  | { success: false; errors: { line: number; column: number; message: string }[] };

/** What a compile came to: the device and checksums, or every error with its line. */
export function compileSummary(result: CompilationResult): GalCompileSummary {
  if (!result.success) {
    return { success: false, errors: result.errors.map(({ line, column, message }) => ({ line, column, message })) };
  }
  return {
    success: true,
    galType: result.galType,
    mode: result.mode ?? null,
    fuseChecksum: hex4(result.fuseChecksum),
    fileChecksum: hex4(result.fileChecksum),
    outputs: result.pinInfo.filter((pin) => pin.type === "OUTPUT").length,
  };
}

/** The compiled design, or the refusal every tool that needs one gives when the source does not compile. */
export function compiled(result: CompilationResult): CompileResult {
  if (result.success) return result;
  throw new AgentToolError(
    "conflict",
    `The source does not compile (${formatCount(result.errors.length, "error")}); read them with gal_get_output, part "summary", and fix the source first.`,
  );
}

/** The traced equations, keyed by fuse-matrix row, as the internals view computes them. */
function traced(result: CompileResult) {
  const inputColumns = getInputColumns(result.galType, result.mode, result.pinInfo);
  const olmcs = getOLMCDisplayInfos(result.galType, result.pinInfo, result.olmcConfigs, result.mode);
  const paths = traceActivePaths(result.galType, result.mode, result.jedec, inputColumns, result.olmcConfigs);
  return { inputColumns, olmcs, paths };
}

export interface DescribeOptions {
  /** The fuse to describe, for part "fuse". */
  fuse?: number;
  /** Whether the JEDEC tab shows the file with its security fuse set, for part "jedec". */
  securityFuse?: boolean;
  /** The .jed file `result` was read from, where the tabs show one in place of the compile. */
  opened?: Pick<OpenedJedec, "name" | "securityFuse" | "note">;
  offset?: number;
  limit?: number;
}

/** One part of the output, as JSON. */
export function describeOutput(result: CompilationResult, part: GalOutputPart, options: DescribeOptions = {}): unknown {
  const { opened } = options;
  if (part === "summary") {
    // Of a file: what it is a file of, besides what a compile's summary says.
    return opened ? { ...compileSummary(result), file: opened.name, securityFuse: opened.securityFuse, note: opened.note } : compileSummary(result);
  }
  const ok = compiled(result);
  switch (part) {
    case "jedec": {
      // What the JEDEC tab shows: a file that was opened as it is, else the compile's own file, or that with its security fuse set.
      const securityFuse = opened ? opened.securityFuse : (options.securityFuse ?? false);
      const text = opened ? ok.jedecText : jedecOutput(ok, securityFuse).text;
      return { galType: ok.galType, securityFuse, ...pageText(text, options) } satisfies TextPage & {
        galType: string;
        securityFuse: boolean;
      };
    }
    case "pins": {
      // Where a pin enters the AND array, as its label says in the internals view.
      const inputs = new Map(getInputColumns(ok.galType, ok.mode, ok.pinInfo).map((input) => [input.pinNumber, input]));
      return ok.pinInfo.map((pin) => {
        const input = inputs.get(pin.number);
        return {
          pin: pin.number,
          name: pin.name,
          type: pin.type,
          negated: pin.isNegated,
          olmc: pin.olmcIndex ?? null,
          ...(input && { columns: { true: input.trueColumn, complement: input.complementColumn }, ...(input.isFeedback && { feedback: true }) }),
        };
      });
    }
    case "olmcs": {
      const { olmcs, paths } = traced(ok);
      return olmcs.map((olmc) => {
        const path = paths.find((candidate) => candidate.index === olmc.index);
        return {
          olmc: olmc.index,
          pin: olmc.pinNumber,
          name: olmc.pinName,
          type: olmc.config.pinType,
          polarity: olmc.config.active,
          tristate: olmc.config.triCon,
          // The tooltip breaks a long sum across lines; an agent reads it on one.
          equation: path && olmc.hasActiveOutput ? formatOLMCEquation(path, olmc.pinName).replace(/\s*\n\s*/g, " ") : null,
        };
      });
    }
    case "terms": {
      const { inputColumns, olmcs, paths } = traced(ok);
      // The device's own two terms on a GAL22V10, which are no macrocell's: AR and SP.
      const pseudo = tracePseudoTerms(ok.galType, ok.jedec, inputColumns);
      const expressions = new Map([...paths.flatMap((path) => [...path.controlTerms, ...path.activeTerms]), ...pseudo].map((term) => [term.globalRow, term.booleanExpression] as const));
      const numColumns = getChipConfig(ok.galType).numColumns;
      const terms = productTermInfos(ok.jedec.fuseMatrix, numColumns, olmcs, expressions, getPseudoTermInfos(ok.galType));
      const active = terms.filter((term) => term.isActive);
      const ofDevice = (term: (typeof terms)[number]) => term.control === "AR" || term.control === "SP";
      return {
        rows: terms.length,
        unused: terms.length - active.length,
        // `role` tells an output's own terms from its control rows, named by the suffix that writes them (.E, .CLK, .ARST, .APRST),
        // and from the device's AR and SP, which have no macrocell: they act on every register.
        active: active.map((term) => ({ olmc: ofDevice(term) ? null : term.olmcIndex, term: term.termIndex, row: term.globalRow, expression: term.booleanExpression ?? null, role: term.control ?? "output" })),
      };
    }
    case "fuse": {
      const numColumns = getChipConfig(ok.galType).numColumns;
      const count = ok.jedec.fuseMatrix.length;
      if (options.fuse === undefined || options.fuse >= count) {
        throw new AgentToolError("invalid-input", `Give "fuse" as a fuse index from 0 to ${count - 1} for part "fuse".`);
      }
      const { inputColumns } = traced(ok);
      const row = Math.floor(options.fuse / numColumns);
      return fuseCellInfo(ok.jedec.fuseMatrix, numColumns, inputColumns, row, options.fuse % numColumns);
    }
  }
}
