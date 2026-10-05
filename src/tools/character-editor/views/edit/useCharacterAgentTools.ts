/**
 * The editor's agent tools for characters: reading and drawing them as rows
 * of `#` and `.`, the selection, the transforms and character operations, the
 * modals that add characters, and the view. Each runs the editor hook's own
 * action, or the page handler the button or modal runs.
 *
 * Every action acts on the editor's selection, so a call that names
 * characters selects them first, in its own commit, and acts in the next.
 *
 * @module tools/character-editor/views/edit/useCharacterAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentLeaveGuard } from "@/core/agent/hooks/useAgentLeaveGuard";
import { useAgentTools, type AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import { AgentToolError } from "@/core/agent/lib/registry";
import { createEmptyFilterState } from "@/tools/character-editor/lib/library/filters";
import { findSet, listSets } from "@/tools/character-editor/lib/agent/library";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { EDIT_CHARACTER_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { findPresetIdByColors, getPresetById, saveCustomColors, saveSelectedPreset } from "@/tools/character-editor/lib/data/colorPresets";
import { characterRows, parseCharacterRows, textRows } from "@/tools/character-editor/lib/glyphText";
import { deserializeCharacterSet } from "@/tools/character-editor/lib/import/binary";
import { parseTextToCharacters } from "@/tools/character-editor/lib/import/textImport";
import { charactersFromSet } from "@/tools/character-editor/lib/library/newSets";
import { calculateSimilarities } from "@/tools/character-editor/lib/similarity";
import { getCharacterCount } from "@/tools/character-editor/lib/types";
import { checkIndices, openSet, selection, type EditAgentState } from "@/tools/character-editor/views/edit/agentState";

export function useCharacterAgentTools(state: EditAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const editor = () => {
    openSet(latest.current);
    return latest.current.editor;
  };
  const describeSelection = () => ({ focused: latest.current.editor.selectedIndex, selected: selection(latest.current) });
  const librarySet = (ref: string) => findSet(latest.current.library.characterSets, ref);
  /** Select the characters a call names, so the action that follows acts on them. */
  const selectFirst = (indices: number[] | undefined, ctx: AgentBindingContext) => {
    if (!indices) return;
    checkIndices(latest.current, indices);
    ctx.commit(() => latest.current.editor.selectIndices(indices));
  };

  useAgentLeaveGuard(state.editor.isDirty, state.leaveWarning);

  useAgentTools(
    EDIT_CHARACTER_SPECS,
    {
      charrom_get_set: () => {
        const { metadata } = openSet(latest.current);
        const { editor: open, view, snapshots, notes, recovery } = latest.current;
        const { config } = open;
        return {
          id: metadata.id,
          name: metadata.name,
          ...(metadata.description && { description: metadata.description }),
          ...(metadata.manufacturer && { manufacturer: metadata.manufacturer }),
          ...(metadata.system && { system: metadata.system }),
          ...(metadata.chip && { chip: metadata.chip }),
          ...(metadata.locale && { locale: metadata.locale }),
          ...(metadata.source && { source: metadata.source }),
          ...(metadata.tags?.length && { tags: metadata.tags }),
          ...(metadata.isBuiltIn && { builtIn: true }),
          width: config.width,
          height: config.height,
          padding: config.padding,
          bitDirection: config.bitDirection,
          ...(config.byteOrder && { byteOrder: config.byteOrder }),
          characters: open.characters.length,
          unsavedChanges: open.isDirty,
          ...describeSelection(),
          history: { current: open.historyIndex, steps: open.history.length },
          view: {
            zoom: view.zoom,
            colors: findPresetIdByColors(view.colors),
            ...(view.overlay && { overlay: { id: view.overlay.metadata.id, name: view.overlay.metadata.name, mode: view.overlayMode } }),
          },
          snapshots: snapshots.snapshots.length,
          notes: notes.notes.length,
          ...(recovery.pending && { recoveredChangesWaiting: true }),
        };
      },
      charrom_read_characters: ({ start, count, indices }) => {
        const { characters, selectedIndex } = editor();
        if (indices && (start !== undefined || count !== undefined)) throw new AgentToolError("invalid-input", "Give indices, or a start and count, not both.");
        const wanted = indices ?? Array.from({ length: count ?? 16 }, (_, offset) => (start ?? selectedIndex) + offset).filter((index) => index < characters.length);
        checkIndices(latest.current, wanted);
        return { total: characters.length, characters: wanted.map((index) => ({ index, rows: characterRows(characters[index]!) })) };
      },
      charrom_select_characters: ({ indices, all, move }, ctx) => {
        editor();
        if ([indices, all || undefined, move].filter((given) => given !== undefined).length !== 1) throw new AgentToolError("invalid-input", "Give one of indices, all or move.");
        if (indices) selectFirst(indices, ctx);
        else if (all) ctx.commit(() => latest.current.editor.selectAll());
        else ctx.commit(() => latest.current.navigate[move!]());
        return describeSelection();
      },
      charrom_set_characters: ({ characters }, ctx) => {
        const { config } = editor();
        const drawn = [...latest.current.editor.characters];
        for (const { index, rows } of characters) {
          checkIndices(latest.current, [index]);
          const parsed = parseCharacterRows(rows, config.width, config.height);
          if (typeof parsed === "string") throw new AgentToolError("invalid-input", `Character ${index}: ${parsed}`);
          drawn[index] = parsed;
        }
        const indices = new Set(characters.map(({ index }) => index));
        ctx.commit(() => latest.current.editor.replaceCharactersAtIndices(drawn, indices, "Draw characters"));
        return { changed: [...indices].sort((a, b) => a - b) };
      },
      charrom_transform_characters: ({ op, indices, wrap, scale, anchor, algorithm }, ctx) => {
        editor();
        if (op !== "scale" && (scale !== undefined || anchor !== undefined || algorithm !== undefined)) throw new AgentToolError("invalid-input", "scale, anchor and algorithm are for op scale.");
        if (!op.startsWith("shift-") && wrap !== undefined) throw new AgentToolError("invalid-input", "wrap is for the shift ops.");
        selectFirst(indices, ctx);
        ctx.commit(() => {
          const open = latest.current.editor;
          if (op === "rotate-left" || op === "rotate-right") open.rotateSelected(op === "rotate-left" ? "left" : "right");
          else if (op.startsWith("shift-")) open.shiftSelected(op.slice("shift-".length) as "up" | "down" | "left" | "right", wrap ?? true);
          else if (op === "flip-horizontal") open.flipSelectedHorizontal();
          else if (op === "flip-vertical") open.flipSelectedVertical();
          else if (op === "invert") open.invertSelected();
          else if (op === "clear") open.clearSelected();
          else if (op === "fill") open.fillSelected();
          else if (op === "center") open.centerSelected();
          else open.scaleSelected(scale ?? 2, anchor ?? "mc", algorithm ?? "nearest");
        });
        return { op, characters: selection(latest.current) };
      },
      charrom_edit_characters: ({ op, indices, from, order }, ctx) => {
        const count = editor().characters.length;
        if (op !== "copy" && from !== undefined) throw new AgentToolError("invalid-input", "from is for op copy.");
        if (op !== "reorder" && order !== undefined) throw new AgentToolError("invalid-input", "order is for op reorder.");
        if ((op === "add" || op === "reorder") && indices) throw new AgentToolError("invalid-input", `${op} takes no indices.`);
        if (op === "insert" && indices && indices.length !== 1) throw new AgentToolError("invalid-input", "insert takes one index, the character to insert after.");
        if (op === "reorder") {
          const valid = order!.length === count && new Set(order).size === count && order!.every((index) => index < count);
          if (!valid) throw new AgentToolError("invalid-input", `order must list each of the ${count} characters, 0 to ${count - 1}, once.`);
          ctx.commit(() => {
            const { characters, setCharacters } = latest.current.editor;
            setCharacters(order!.map((index) => characters[index]!));
          });
          return { order: "changed", characters: count };
        }
        if (op === "copy") {
          if (from === undefined) throw new AgentToolError("invalid-input", "copy needs from, the character to copy.");
          checkIndices(latest.current, [from]);
        }
        selectFirst(indices, ctx);
        if (op === "delete" && latest.current.editor.selectedIndices.size >= count) throw new AgentToolError("conflict", "A set keeps at least one character; leave one out.");
        if (op === "copy") {
          // One commit per target: copies made in one tick read the same state, and all but the last are lost.
          for (const target of selection(latest.current)) ctx.commit(() => latest.current.editor.copyCharacter(from!, target));
        } else {
          ctx.commit(() => {
            const { editor: open, actions } = latest.current;
            if (op === "add") open.addCharacter();
            else if (op === "insert") open.insertCharacterAfter();
            else if (op === "duplicate") open.duplicateSelected();
            else actions.deleteCharacters();
          });
        }
        return { characters: latest.current.editor.characters.length, ...describeSelection() };
      },
      charrom_add_from_set: ({ set, indices, anchor }, ctx) => {
        const { config } = editor();
        const from = librarySet(set);
        const available = getCharacterCount(from);
        const taken = indices ?? Array.from({ length: available }, (_, index) => index);
        const past = taken.find((index) => index >= available);
        if (past !== undefined) throw new AgentToolError("invalid-input", `"${from.metadata.name}" has ${available} characters; there is no ${past}.`);
        const characters = charactersFromSet(from, taken, config, anchor ?? "tl");
        const first = latest.current.editor.characters.length;
        ctx.commit(() => latest.current.editor.addCharacters(characters));
        return { added: characters.length, first, characters: latest.current.editor.characters.length };
      },
      charrom_paste_bytes: ({ text, width, height, padding, bitDirection, byteOrder }, ctx) => {
        const { config } = editor();
        const result = parseTextToCharacters(text, {
          charWidth: width ?? config.width,
          charHeight: height ?? config.height,
          padding: padding ?? config.padding,
          bitDirection: bitDirection ?? config.bitDirection,
          byteOrder: byteOrder ?? config.byteOrder,
        });
        if (result.error) throw new AgentToolError("invalid-input", result.error);
        if (result.characters.length === 0) throw new AgentToolError("invalid-input", "The text holds no characters' worth of bytes.");
        const first = latest.current.editor.characters.length;
        ctx.commit(() => latest.current.actions.addPastedCharacters(result.characters));
        return { added: result.characters.length, first, detectedFormat: result.detectedFormat, invalidValues: result.invalidCount };
      },
      charrom_resize_set: ({ width, height, anchor }, ctx) => {
        editor();
        ctx.commit(() => latest.current.editor.resizeCharacters(width, height, anchor ?? "tl"));
        const { config } = latest.current.editor;
        return { width: config.width, height: config.height };
      },
      charrom_set_view: ({ zoom, fit, colors, customColors, overlay, overlayMode }, ctx) => {
        editor();
        if (zoom !== undefined && fit) throw new AgentToolError("invalid-input", "Give zoom or fit, not both.");
        if (colors && customColors) throw new AgentToolError("invalid-input", "Give colors or customColors, not both.");
        const overlaySet = overlay ? deserializeCharacterSet(librarySet(overlay)) : undefined;
        if (overlaySet?.metadata.id === latest.current.characterSet!.metadata.id) throw new AgentToolError("invalid-input", "A set cannot overlay itself; choose another.");
        ctx.commit(() => {
          const { view } = latest.current;
          if (zoom !== undefined) view.setZoom(zoom);
          if (fit) view.zoomToFit();
          if (colors) {
            const preset = getPresetById(colors)!;
            saveSelectedPreset(preset.id);
            view.setColors({ foreground: preset.foreground, background: preset.background, gridColor: preset.gridColor });
          }
          if (customColors) {
            const chosen = { foreground: customColors.foreground, background: customColors.background, gridColor: customColors.grid };
            saveCustomColors(chosen);
            saveSelectedPreset("custom");
            view.setColors(chosen);
          }
          if (overlay !== undefined) view.setOverlay(overlaySet ?? null);
          if (overlayMode) view.setOverlayMode(overlayMode);
        });
        const { view } = latest.current;
        return {
          zoom: view.zoom,
          colors: findPresetIdByColors(view.colors),
          overlay: view.overlay ? { name: view.overlay.metadata.name, mode: view.overlayMode } : null,
        };
      },
      charrom_preview_text: ({ text }) => {
        const { characters, config } = editor();
        return { lines: text.split("\n").length, rows: textRows(characters, config, text) };
      },
      charrom_find_similar: async ({ limit }, ctx) => {
        editor();
        await ctx.waitFor(() => !latest.current.library.loading, { what: "the library" });
        const { editor: open, library, characterSet } = latest.current;
        const ranked = calculateSimilarities(open.characters, open.config, library.characterSets, characterSet!.metadata.id);
        return {
          sets: ranked.slice(0, limit ?? 10).map((similar) => ({
            id: similar.characterSetId,
            name: similar.characterSetName,
            width: similar.config.width,
            height: similar.config.height,
            match: Math.round(similar.matchPercentage * 10) / 10,
            compared: similar.matchedCharacters,
            characters: similar.totalCharacters,
          })),
        };
      },
      charrom_list_sets: async (input, ctx) => {
        editor();
        await ctx.waitFor(() => !latest.current.library.loading, { what: "the library" });
        return listSets(latest.current.library.characterSets, input, { filters: createEmptyFilterState(), sortField: "name", sortDirection: "asc", sizes: [] });
      },
      charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
    },
    { ready: state.characterSet !== null },
  );
}
