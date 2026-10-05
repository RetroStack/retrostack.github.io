/**
 * The Compare page's agent tools: load the two files, read the differences,
 * and move through them as the page's navigation does.
 *
 * @module tools/binary-editor/views/compare/useCompareAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { readFileArgument } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { COMPARE_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { getDiffSummary, getRegionAtOffset, steppedRegionIndex, type DiffRegion, type DiffResult } from "@/tools/binary-editor/lib/diff/compare";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { formatFileSize } from "@/tools/binary-editor/lib/utils/formatting";

export interface CompareFile {
  name: string;
  size: number;
  data: Uint8Array;
}

export interface CompareAgentState {
  leftFile: CompareFile | null;
  rightFile: CompareFile | null;
  /** The comparison, once it has been made for the files now loaded. */
  diffResult: DiffResult | null;
  focusOffset: number;
  currentRegionIndex: number;
  setLeftFile(file: CompareFile | null): void;
  setRightFile(file: CompareFile | null): void;
  swap(): void;
  clear(): void;
  navigate(region: DiffRegion, index: number): void;
  focus(offset: number): void;
  push(href: string): void;
}

/** Bytes shown per side of a region; a longer region says how many more it has. */
const REGION_BYTES = 32;

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0").toUpperCase()).join(" ");

export function useCompareAgentTools(state: CompareAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const loadFile = async (file: Parameters<typeof readFileArgument>[0]): Promise<CompareFile> => {
    const { bytes, name } = await readFileArgument(file);
    if (bytes.length > MAX_FILE_SIZE) throw new AgentToolError("invalid-input", `File too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
    return { name, size: bytes.length, data: bytes };
  };

  const describeFile = (file: CompareFile | null) => (file ? { name: file.name, size: file.size } : null);

  const position = () => {
    const { diffResult, focusOffset, currentRegionIndex } = latest.current;
    return { offset: focusOffset, region: currentRegionIndex >= 0 ? currentRegionIndex : null, regions: diffResult?.regions.length ?? 0 };
  };

  const compared = () => {
    const { diffResult } = latest.current;
    if (!diffResult) throw new AgentToolError("conflict", "Load both files first (binrom_compare_files).");
    return diffResult;
  };

  useAgentTools(COMPARE_SPECS, {
    binrom_compare_files: async ({ original, modified, swap, clear }, ctx) => {
      if (clear && (original || modified || swap)) throw new AgentToolError("invalid-input", "clear removes both files; give it alone.");
      const [left, right] = await Promise.all([original && loadFile(original), modified && loadFile(modified)]);
      ctx.commit(() => {
        if (clear) latest.current.clear();
        if (left) latest.current.setLeftFile(left);
        if (right) latest.current.setRightFile(right);
      });
      if (swap) ctx.commit(() => latest.current.swap());
      const { leftFile, rightFile } = latest.current;
      if (leftFile && rightFile) await ctx.waitFor(() => latest.current.diffResult !== null, { what: "the comparison" });
      const { diffResult } = latest.current;
      return {
        original: describeFile(latest.current.leftFile),
        modified: describeFile(latest.current.rightFile),
        ...(diffResult && { summary: getDiffSummary(diffResult), stats: diffResult.stats, ...position() }),
      };
    },
    binrom_get_differences: ({ offset = 0, limit = 50 }) => {
      const diffResult = compared();
      const { leftFile, rightFile } = latest.current;
      return {
        total: diffResult.regions.length,
        offset,
        regions: diffResult.regions.slice(offset, offset + limit).map((region, i) => {
          const end = Math.min(region.endOffset + 1, region.startOffset + REGION_BYTES);
          return {
            index: offset + i,
            type: region.type,
            start: region.startOffset,
            end: region.endOffset,
            length: region.length,
            original: hex(leftFile!.data.subarray(region.startOffset, end)),
            modified: hex(rightFile!.data.subarray(region.startOffset, end)),
            ...(region.length > REGION_BYTES && { moreBytes: region.length - REGION_BYTES }),
          };
        }),
      };
    },
    binrom_set_compare_view: ({ step, region, offset }, ctx) => {
      const given = [step, region, offset].filter((value) => value !== undefined).length;
      if (given !== 1) throw new AgentToolError("invalid-input", "Give exactly one of step, region or offset.");
      const diffResult = compared();
      if (offset !== undefined) {
        if (offset >= diffResult.maxLength) throw new AgentToolError("invalid-input", `Offset ${offset} is past the end; the larger file has ${diffResult.maxLength} bytes.`);
        ctx.commit(() => latest.current.focus(offset));
      } else {
        const count = diffResult.regions.length;
        if (count === 0) throw new AgentToolError("conflict", "The files are identical; there is no difference to show.");
        const index = region ?? steppedRegionIndex(count, latest.current.currentRegionIndex, step!);
        if (index >= count) throw new AgentToolError("invalid-input", `There are ${count} regions; the last is ${count - 1}.`);
        ctx.commit(() => latest.current.navigate(diffResult.regions[index]!, index));
      }
      // The page's current region is the last one at or before the focus; the focus may be past its end.
      const inside = getRegionAtOffset(diffResult, latest.current.focusOffset);
      return { ...position(), ...(inside && { regionType: inside.type }) };
    },
    binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
  });
}
