/**
 * ROM Export's agent tools, bound to the wizard.
 *
 * Choosing ROMs, the format and its options calls the wizard's own actions,
 * so the page shows what the agent chose. Exporting builds the file the
 * Download button saves, and hands it back unless the call asks to save it.
 *
 * @module tools/character-editor/views/rom-export/useRomExportAgentTools
 */

import { formatCount } from "@/core/lib/utils/formatting";
import { useLayoutEffect, useRef } from "react";
import { useAgentTools, type AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, textOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { useToast } from "@/core/components/toast/useToast";
import { getCharacterCount } from "@/core/lib/rom/types";
import type { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { AGENT_LAYOUT_MODES, ROM_EXPORT_SPECS } from "@/tools/character-editor/lib/agent/romexport/specs";
import { buildRomExport, defaultLayoutOptionsFor, romExportProblem, toRomEntries } from "@/tools/character-editor/lib/export/buildRomExport";
import { getDefaultLayoutOptions, type LayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { isModeAvailable } from "@/tools/character-editor/lib/export/multiValidation";
import type { WizardStep } from "@/tools/character-editor/lib/export/wizardTypes";
import { bytesPerCharacter } from "@/tools/character-editor/lib/types";
import { findSet } from "@/tools/character-editor/lib/agent/library";
import { addressMap } from "@/tools/character-editor/lib/export/romExportPreview";

/** The fields each layout's options panel offers. */
const LAYOUT_FIELDS: Record<(typeof AGENT_LAYOUT_MODES)[number], readonly string[]> = {
  pack: ["padToSize", "padToPowerOf2", "fillerByte"],
  slot: ["slotSize", "addressingDirection", "invertAddressBits", "baseAddress", "fillerByte"],
  "page-aligned": ["pageSize", "baseAddress", "minimumTotalSize", "fillerByte"],
  banked: ["bankSize", "headerFormat", "addressingDirection", "baseAddress", "fillerByte"],
  interleaved: ["unit", "padShorter", "swapByteOrder", "fillerByte"],
  mirrored: ["targetSize", "truncateToTarget", "baseAddress", "fillerByte"],
  split: ["wordSize", "byteOrder", "oddSizeHandling", "outputSeparateFiles", "fillerByte"],
};

/** Formats whose file is text, returned as text rather than bytes. */
const TEXT_FILE = /\.(json|h|asm|bdf)$/;

/** Why Next cannot move on from each step, as its disabled button means. */
const BLOCKED: Record<WizardStep, string> = {
  1: "Choose at least one ROM first (romexport_set_roms).",
  2: "Choose a format first.",
  3: "The layout cannot be built from these ROMs; romexport_get_export says why.",
  4: "Step 4 is the last.",
};

const without = <T extends object>(value: T, keys: readonly string[]) => Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));

export function useRomExportAgentTools(wizard: UseExportWizardReturn): void {
  const library = useCharacterLibrary();
  const toast = useToast();
  const latest = useRef({ wizard, library, toast });
  useLayoutEffect(() => {
    latest.current = { wizard, library, toast };
  });

  const current = () => {
    const { wizard: now } = latest.current;
    if (now.error) throw new AgentToolError("unavailable", `The wizard could not start: ${now.error}`);
    return now;
  };

  /** A library set by id, or by its exact name when one set has it. */
  const librarySet = (ref: string) => findSet(latest.current.library.characterSets, ref, "romexport_list_roms");
  /** A chosen ROM by id or exact name. */
  const chosen = (ref: string) => {
    const rom = current().roms.find((candidate) => candidate.id === ref || candidate.name.trim().toLowerCase() === ref.trim().toLowerCase());
    if (!rom) throw new AgentToolError("not-found", `"${ref}" is not among the ROMs chosen for export.`);
    return rom;
  };

  const describeRoms = () =>
    current().roms.map(({ id, name, characterCount, size, type }) => ({ id, name, characters: characterCount, size, ...(type === "raw-binary" && { rawBinary: true }) }));
  const describeExport = () => {
    const now = current();
    // The last step's address map, without the colours it is drawn in.
    const addresses = addressMap(now.roms, now.loadedCharacterSets, now.formatOptions)?.map((row) => without(row, ["color"]));
    return {
      step: now.currentStep,
      stepName: now.stepLabels[now.currentStep - 1],
      roms: describeRoms(),
      totalSize: now.totalSize,
      // The file's own size, where the layout decides it: a binary's slots, banks and padding.
      ...(now.sizeLine.label === "File Size" ? { fileSize: now.sizeLine.bytes } : {}),
      ...(addresses ? { addressMap: addresses } : {}),
      format: now.exportFormat,
      options: now.formatOptions,
      filename: now.filename,
      // As the options step says under the byte layout.
      ...(now.byteLayoutMismatch ? { byteLayoutNote: now.byteLayoutMismatch } : {}),
    };
  };

  /** Moves the wizard to `step` the way its controls can: back freely, forward one Next at a time. */
  const showStep = (step: WizardStep, ctx: AgentBindingContext) => {
    if (step <= current().currentStep) {
      ctx.commit(() => current().goToStep(step));
      return;
    }
    while (current().currentStep < step) {
      const now = current();
      if (!now.canGoNext) throw new AgentToolError("conflict", BLOCKED[now.currentStep]);
      ctx.commit(() => now.goNext());
    }
  };

  useAgentTools(
    ROM_EXPORT_SPECS,
    {
      romexport_list_roms: ({ search, offset, limit }) => {
        const chosenIds = new Set(current().selectedRomIds);
        const query = search?.trim().toLowerCase();
        // As Add ROMs filters the library: sets not chosen yet, by name, description, manufacturer or system.
        const available = latest.current.library.characterSets.filter(
          ({ metadata }) =>
            !chosenIds.has(metadata.id) &&
            (!query || [metadata.name, metadata.description, metadata.manufacturer, metadata.system].some((field) => field?.toLowerCase().includes(query))),
        );
        const start = offset ?? 0;
        return {
          chosen: describeRoms(),
          available: available.slice(start, start + (limit ?? 50)).map((set) => {
            const characters = getCharacterCount(set);
            return {
              id: set.metadata.id,
              name: set.metadata.name,
              ...(set.metadata.isBuiltIn && { builtIn: true }),
              ...(set.metadata.manufacturer && { manufacturer: set.metadata.manufacturer }),
              ...(set.metadata.system && { system: set.metadata.system }),
              characters,
              size: characters * bytesPerCharacter(set.config),
            };
          }),
          matched: available.length,
          offset: start,
        };
      },
      romexport_set_roms: async ({ clear, add, remove, order }, ctx) => {
        // Every name is found before anything changes.
        const removing = (remove ?? []).map((ref) => chosen(ref).id);
        const adding = (add ?? []).map((ref) => librarySet(ref).metadata.id);
        if (clear) ctx.commit(() => current().clearRoms());
        for (const id of removing) if (!clear) ctx.commit(() => current().removeRom(id));
        if (adding.length > 0) {
          await current().addRoms(adding);
          await ctx.waitFor(() => adding.every((id) => latest.current.wizard.roms.some((rom) => rom.id === id)), { what: "the ROMs to load" });
        }
        if (order) {
          const ids = order.map((ref) => chosen(ref).id);
          const now = current().roms.map((rom) => rom.id);
          if (ids.length !== now.length || new Set(ids).size !== ids.length) {
            throw new AgentToolError("invalid-input", `order must list each of the ${now.length} chosen ROMs once.`);
          }
          // One drag per place, from the first.
          ids.forEach((id, to) => {
            const from = current().roms.findIndex((rom) => rom.id === id);
            if (from !== to) ctx.commit(() => current().reorderRoms(from, to));
          });
        }
        return { chosen: describeRoms(), totalSize: current().totalSize };
      },
      romexport_set_options: (input, ctx) => {
        const before = current();
        const format = input.format ?? before.exportFormat;
        // Each section belongs to one format; checked before anything changes.
        const sections = { binary: "binary", layout: "binary", sourceCode: "source-code", png: "png", referenceSheet: "reference-sheet", json: "json", psf: "psf", bdf: "bdf" } as const;
        for (const [section, owner] of Object.entries(sections)) {
          if (input[section as keyof typeof sections] && format !== owner) {
            throw new AgentToolError("conflict", `${section} options are for the ${owner} format, and the format is ${format}.`);
          }
        }
        let layout: LayoutOptions | undefined;
        if (input.layout) {
          const was = before.formatOptions.format === "binary" && input.format === undefined ? before.formatOptions.layoutOptions : getDefaultLayoutOptions("pack");
          const mode = input.layout.mode ?? was.mode;
          const available = isModeAvailable(toRomEntries(before.roms, before.loadedCharacterSets), mode);
          if (!available.available) throw new AgentToolError("conflict", `The ${mode} layout is not available: ${available.reason}.`);
          const fields = without(input.layout, ["mode"]);
          const foreign = Object.keys(fields).filter((key) => !LAYOUT_FIELDS[mode as keyof typeof LAYOUT_FIELDS].includes(key));
          if (foreign.length > 0) throw new AgentToolError("invalid-input", `The ${mode} layout has no ${foreign.join(", ")}.`);
          if (input.layout.wordSize !== undefined && input.layout.wordSize !== 16 && input.layout.wordSize !== 32) throw new AgentToolError("invalid-input", "wordSize is 16 or 32.");
          // A new mode starts from its defaults, as the mode list does.
          const base = mode === was.mode ? was : defaultLayoutOptionsFor(mode, toRomEntries(before.roms, before.loadedCharacterSets));
          layout = { ...base, ...fields } as LayoutOptions;
        }

        if (input.format && input.format !== before.exportFormat) ctx.commit(() => current().setExportFormat(format));
        ctx.commit(() => {
          const now = current();
          const options = now.formatOptions;
          if (input.binary || layout) now.updateBinaryOptions({ ...input.binary, ...(layout && { layoutOptions: layout }) });
          if (input.sourceCode && options.format === "source-code") {
            const { arrayName, includeGuards, labelName, directive, useHex, includeComments, bytesPerLine, ...top } = input.sourceCode;
            const language = top.language ?? options.language;
            const shared = { ...(includeComments !== undefined && { includeComments }), ...(bytesPerLine !== undefined && { bytesPerLine }) };
            now.updateSourceCodeOptions({
              ...top,
              cHeaderOptions: { ...options.cHeaderOptions, ...(arrayName !== undefined && { arrayName }), ...(includeGuards !== undefined && { includeGuards }), ...(language === "c-header" && shared) },
              assemblyOptions: { ...options.assemblyOptions, ...(labelName !== undefined && { labelName }), ...(directive && { directive }), ...(useHex !== undefined && { useHex }), ...(language === "assembly" && shared) },
            });
          }
          if (input.png && options.format === "png") {
            const { multiRomOutput, ...png } = input.png;
            now.updatePngOptions({ ...(multiRomOutput && { multiRomOutput }), pngOptions: { ...options.pngOptions, ...png } });
          }
          if (input.referenceSheet && options.format === "reference-sheet") {
            now.updateReferenceSheetOptions({ referenceSheetOptions: { ...options.referenceSheetOptions, ...input.referenceSheet } });
          }
          if (input.json) now.updateJsonOptions(input.json);
          if (input.psf && options.format === "psf") now.updateFormatOptions(input.psf);
          if (input.bdf && options.format === "bdf") now.updateFormatOptions(input.bdf);
        });
        // After the format, which suggests a filename of its own.
        if (input.filename !== undefined) ctx.commit(() => current().setFilename(input.filename!));
        return describeExport();
      },
      romexport_get_export: () => describeExport(),
      romexport_export_roms: async ({ download, offset, limit }, ctx) => {
        const now = current();
        if (now.roms.length === 0 || !now.filename) throw new AgentToolError("conflict", "Choose ROMs and a filename first, as Download needs both.");
        // As the options step says, and as Download refuses.
        const problem = romExportProblem(now.roms, now.loadedCharacterSets, now.formatOptions);
        if (problem) throw new AgentToolError("conflict", `${problem}. Change the layout (romexport_set_options) or the ROMs first.`);
        const { blob, filename } = await buildRomExport(now.roms, now.loadedCharacterSets, now.formatOptions, now.filename);
        const out = TEXT_FILE.test(filename)
          ? textOutput(await blob.text(), { name: filename, type: blob.type, download, offset, limit })
          : await fileOutput(new Uint8Array(await blob.arrayBuffer()), { name: filename, type: blob.type, download });
        // As Download says once it has saved the file, in its toast and on the last step.
        if (download) {
          latest.current.toast.success(`Exported ${formatCount(now.roms.length, "ROM")}`);
          ctx.commit(() => current().noteExported({ filename, size: blob.size }));
        }
        return out;
      },
      romexport_set_view: ({ step }, ctx) => {
        showStep(step as WizardStep, ctx);
        return { step: current().currentStep, stepName: current().stepLabels[current().currentStep - 1] };
      },
    },
    { ready: (!wizard.loading && !library.loading) || wizard.error !== null },
  );
}
