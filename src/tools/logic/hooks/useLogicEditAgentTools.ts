/**
 * The Logic Simulator's editing tools: reading the sheet, placing and wiring
 * devices, arranging and decorating, the clipboard, undo, files, export and
 * the view.
 *
 * Each step that the editor takes in a separate event (pick a device, then
 * click where it goes; click a pin, then the other end) runs in its own
 * commit, against the slices the step before it rendered.
 *
 * @module tools/logic/hooks/useLogicEditAgentTools
 */

import type { RefObject } from "react";
import { useLatest } from "@/core/hooks/useLatest";
import { useAgentTools, type AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, pageText, readFileArgument, textOutput, asFile } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { SchematicViewport } from "@/tools/logic/components/SchematicCanvas";
import { applyDeviceConfigChange } from "@/tools/logic/lib/apply-device-config-change";
import { useContentBounds } from "@/tools/logic/hooks/useContentBounds";
import { useLatestSchematic, type LatestSchematic } from "@/tools/logic/hooks/useLatestSchematic";
import { useSchematicExport } from "@/tools/logic/hooks/useSchematicExport";
import { LOGIC_EDIT_SPECS, SAVE_OVER_SCHEMATIC_FILE } from "@/tools/logic/lib/agent/logic/specs";
import { quoteName } from "@/core/agent/lib/confirmText";
import { VfsError } from "@/core/vfs/lib/errors";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { newFileTarget } from "@/core/vfs/lib/newFileTarget";
import type { SchematicFilesHandle } from "@/tools/logic/components/SchematicFileStrip";
import { isSchematicFile, NotASchematicFile } from "@/tools/logic/hooks/useSchematicDocumentFile";
import { LOGIC_SCHEMATIC_TYPE_ID } from "@/tools/logic/lib/storage/keys";
import {
  catalogue,
  configValue,
  decorationFromInput,
  describeSchematic,
  describeType,
  deviceType,
  selectedIds,
  selectionFor,
  sortIds,
  noDevice,
} from "@/tools/logic/lib/agent/logic/describe";
import { translateDecoration } from "@/tools/logic/lib/decoration-geometry";
import { gatherCompanions, moveCompanions } from "@/tools/logic/lib/drag-companions";
import { decorationPropertyChanges } from "@/tools/logic/lib/agent/logic/decoration-properties";
import { saveFileOutput } from "@/tools/logic/lib/agent/logic/save-file";
import { companionSheet } from "@/tools/logic/hooks/useDragCompanions";
import { loadFailureNotice, loadSuccessNotice } from "@/tools/logic/lib/notices";
import { sheetProblem } from "@/tools/logic/lib/sub-sheet";
import type { CompositePin, DeviceId, EditorNotice, JunctionId, LoadResult, WireId } from "@/tools/logic/lib/types";
import { bytesToDataUrl } from "@/core/lib/encoding/base64";
import { errorMessage } from "@/core/lib/errors";

/** Where a wire starts or ends, as a call gives it. */
interface WireEnd {
  device?: string;
  pin?: string;
  junction?: string;
  wire?: string;
  x?: number;
  y?: number;
}

/** A notice as one line. */
function noticeText(notice: EditorNotice | null | undefined): string | undefined {
  return notice ? [notice.title, notice.detail].filter(Boolean).join(": ") : undefined;
}

const ON_SHEET = "Edits are made in edit mode; switch with logic_set_mode.";

function requireEdit(latest: LatestSchematic) {
  if (latest.mode.mode !== "edit") throw new AgentToolError("conflict", ON_SHEET);
}

/** The config entries a call gives, applied as the Properties panel applies each; the wires that lost their pin to it. */
/** A picture from a call's file, as the image tool's file picker reads one: a data URL, with the file's name. */
async function pictureFrom(image: Parameters<typeof readFileArgument>[0]): Promise<{ imageData: string; name: string }> {
  const { name, bytes } = await readFileArgument(image);
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp" }[ext];
  if (!mime) throw new AgentToolError("invalid-input", `${name} is not a PNG, JPEG, GIF, SVG or WebP.`);
  return { imageData: bytesToDataUrl(bytes, mime), name };
}

function applyConfig(latest: LatestSchematic, deviceId: DeviceId, entries: readonly { key: string; value: string }[]): WireId[] {
  const device = latest.runtime.runtime.runtime.getDevice(deviceId);
  if (!device) throw noDevice(deviceId);
  // Read every value first, so one bad entry changes nothing. Each is read
  // against the config as the entries before it will have left it: a bus
  // width given with its signal names decides how many names there are.
  const config = new Map(device.context.config);
  const values = entries.map(({ key, value }) => {
    const read = configValue(device.definition, config.get(key), key, value);
    config.set(key, read);
    for (const [follows, to] of Object.entries(device.definition.onConfigChange?.(key, read, config) ?? {})) config.set(follows, to);
    return [key, read] as const;
  });
  const detached = new Set<WireId>();
  for (const [key, value] of values) {
    const { document } = latest;
    const result = applyDeviceConfigChange(latest.runtime.runtime, deviceId, key, value, { positions: document.positions, wires: document.wires, updateWirePoints: document.updateWirePoints, updateWire: document.updateWire });
    for (const wireId of result.detachedWires) detached.add(wireId);
  }
  return [...detached];
}

/**
 * Why a device's sub-sheet gives it no circuit, for a device that has one:
 * what its row in the Properties panel says under the sheet.
 */
function subSheetProblem(device: NonNullable<ReturnType<LatestSchematic["runtime"]["runtime"]["runtime"]["getDevice"]>>): string | null {
  const metadata = device.definition.getConfigMetadata?.() ?? {};
  const key = Object.keys(metadata).find((name) => metadata[name].type === "schematic-file");
  const text = key === undefined ? undefined : device.context.config.get(key);
  return typeof text === "string" ? sheetProblem(text) : null;
}

export interface LogicEditAgentToolsOptions {
  /** The sheet a previous visit left unsaved, and the recovery dialog's two answers. */
  recovery: { available: boolean; recover(): void; discard(): void };
  /** The canvas's SVG, which image export frames. */
  getSvg(): SVGSVGElement | null;
  /** The canvas's zoom, once it is mounted. */
  viewportRef: RefObject<SchematicViewport | null>;
  /** The strip that ties the sheet to a file in Files: what its Open and Save do. */
  files: RefObject<SchematicFilesHandle | null>;
}

export function useLogicEditAgentTools({ getSvg, viewportRef, recovery, files }: LogicEditAgentToolsOptions): void {
  const latest = useLatestSchematic();
  /** The file in Files the sheet belongs to: its path, and whether the sheet has work the file does not. */
  const sheetFile = () => {
    const node = files.current?.node();
    return node ? { path: node.path, unsaved: latest.current.file.isDirty } : null;
  };
  // Read when a call runs: whether a sheet is waiting changes as it is answered.
  const waiting = useLatest(recovery);
  const getContentBounds = useContentBounds();
  const { buildExport } = useSchematicExport({ getSvg, getContentBounds });
  const state = () => latest.current;

  /** Wait until wires through junctions are connected in the runtime. */
  const settled = (ctx: AgentBindingContext) => ctx.waitFor(() => !state().document.junctionOpsPending(), { what: "the junctions to connect" });

  /** A pin on the sheet, checked against its device's layout. */
  const pinOf = (device: string, pin: string): CompositePin => {
    const layout = state().runtime.runtime.runtime.getDeviceLayout(device as DeviceId);
    if (!state().document.positions.has(device as DeviceId) || !layout) throw noDevice(device);
    if (!Object.hasOwn(layout.pins, pin)) throw new AgentToolError("not-found", `${device} has no pin ${pin}; its pins are ${Object.keys(layout.pins).join(", ")}.`);
    return { deviceId: device as DeviceId, pinName: pin };
  };

  /** A junction for a wire end given as a junction, or made on a wire as clicking on it makes one. */
  const junctionAt = (end: WireEnd, ctx: AgentBindingContext): JunctionId => {
    if (end.junction) {
      if (!state().document.junctions.has(end.junction as JunctionId)) throw new AgentToolError("not-found", `There is no junction ${end.junction}.`);
      return end.junction as JunctionId;
    }
    if (!state().document.wires.has(end.wire as WireId)) throw new AgentToolError("not-found", `There is no wire ${end.wire}.`);
    if (end.x === undefined || end.y === undefined) throw new AgentToolError("invalid-input", "A wire end needs x and y on the wire.");
    const made = ctx.commit(() => state().document.createJunctionOnWire({ x: end.x!, y: end.y! }, end.wire as WireId));
    if (!made) throw new AgentToolError("invalid-input", `(${end.x}, ${end.y}) is not on wire ${end.wire}.`);
    return made.junctionId;
  };

  const kindOf = (end: WireEnd) => {
    const given = [end.device !== undefined || end.pin !== undefined, end.junction !== undefined, end.wire !== undefined].filter(Boolean).length;
    if (given !== 1) throw new AgentToolError("invalid-input", "A wire end is one of: device with pin, junction, or wire with x and y.");
    if (end.device !== undefined && end.pin === undefined) throw new AgentToolError("invalid-input", "A device end needs pin.");
    return end.device !== undefined ? "pin" : "junction";
  };

  useAgentTools(LOGIC_EDIT_SPECS, {
    logic_get_state: () => {
      const s = state();
      const status = s.runtime.runtime.status.getSnapshot();
      return {
        mode: s.mode.mode,
        mouseMode: s.mode.editMouseMode,
        touchSelect: s.mode.touchSelectMode,
        counts: {
          devices: s.document.positions.size,
          wires: s.document.wires.size,
          junctions: s.document.junctions.size,
          decorations: s.document.decorations.size,
          groups: s.document.groups.size,
          sniffers: s.debug.sniffers.size,
        },
        selection: selectedIds(s.selection.selection),
        runtime: { tick: s.runtime.runtime.runtime.getTickCount(), queue: s.runtime.runtime.runtime.getQueueSize(), running: status.isRunning, stepping: status.isStepMode, intervalMs: status.tickInterval, hz: status.actualHz, ...(status.stoppedAt.length > 0 && { stoppedAt: [...status.stoppedAt] }) },
        canUndo: s.file.canUndo,
        canRedo: s.file.canRedo,
        unsavedChanges: s.file.isDirty,
        // A previous visit left a sheet unsaved: logic_recover takes it or deletes it.
        recoverable: waiting.current.available,
        // The file in Files the sheet belongs to, as the strip under the toolbar shows it.
        file: sheetFile(),
        canPaste: s.actions.canPaste,
        notice: s.file.notice,
        zoomPercent: Math.round((viewportRef.current?.scale() ?? 1) * 100),
      };
    },

    logic_get_schematic: ({ offset, limit }) => pageText(JSON.stringify(describeSchematic(state().runtime.runtime.runtime, state().document)), { offset, limit }),

    logic_list_devices: ({ type, category, search, advanced }) => {
      if (type) return describeType(type, deviceType(type), true);
      const devices = catalogue({ category, search, advanced });
      return { count: devices.length, devices };
    },

    logic_place_device: ({ type, x, y, config }, ctx) => {
      requireEdit(state());
      deviceType(type);
      // As the catalogue and a click on the sheet do: pick the device, then place it.
      ctx.commit(() => state().interaction.startDevicePlacement(type));
      const deviceId = ctx.commit(() => state().interaction.completeDevicePlacement({ x, y }));
      if (!deviceId) throw new AgentToolError("failed", `${type} could not be placed.`);
      if (config?.length) ctx.commit(() => applyConfig(state(), deviceId, config));
      const position = state().document.positions.get(deviceId);
      return { id: deviceId, x: position?.x ?? x, y: position?.y ?? y };
    },

    logic_connect: async ({ from, to }, ctx) => {
      requireEdit(state());
      const fromKind = kindOf(from);
      const toKind = kindOf(to);
      const fromPin = fromKind === "pin" ? pinOf(from.device!, from.pin!) : null;
      const toPin = toKind === "pin" ? pinOf(to.device!, to.pin!) : null;

      // As clicking does: start at one end, then finish at the other.
      if (fromPin) ctx.commit(() => state().wireDrawing.startFromPin(fromPin));
      else {
        const junctionId = junctionAt(from, ctx);
        ctx.commit(() => state().wireDrawing.startFromJunction(state().document.junctions.get(junctionId)!));
      }
      let wireId: WireId | null;
      if (toPin) wireId = ctx.commit(() => state().wireDrawing.completeAtPin(toPin));
      else {
        const junctionId = junctionAt(to, ctx);
        wireId = ctx.commit(() => state().wireDrawing.completeAtJunction(state().document.junctions.get(junctionId)!));
      }
      if (!wireId) {
        ctx.commit(() => state().wireDrawing.cancel());
        throw new AgentToolError("conflict", noticeText(state().file.notice) ?? "The wire could not be drawn.");
      }
      await settled(ctx);
      const wire = state().document.wires.get(wireId)!;
      return { id: wireId, from: wire.fromPin ? `${wire.fromPin.deviceId}.${wire.fromPin.pinName}` : wire.fromJunction, to: wire.toPin ? `${wire.toPin.deviceId}.${wire.toPin.pinName}` : wire.toJunction };
    },

    logic_delete_items: async ({ ids }, ctx) => {
      requireEdit(state());
      const sorted = sortIds(ids, state().document);
      ctx.commit(() => state().selection.setSelection(selectionFor(sorted)));
      ctx.commit(() => state().actions.deleteSelected());
      await settled(ctx);
      return { deleted: ids };
    },

    logic_move_items: ({ ids, dx, dy }, ctx) => {
      requireEdit(state());
      const sorted = sortIds(ids, state().document);
      if (sorted.wires.length || sorted.junctions.length) throw new AgentToolError("invalid-input", "Wires and junctions move with their devices; give devices and decorations.");
      // Before anything moves: the devices went first, and then the call failed on the decoration.
      for (const decorationId of sorted.decorations) {
        if (state().document.decorations.get(decorationId)!.locked) throw new AgentToolError("conflict", `${decorationId} is locked; unlock it with logic_arrange first.`);
      }
      const [lead] = sorted.devices;
      if (lead) {
        // As a drag on one of several selected items does: the first device
        // is dragged from its own position, the rest go as far with it, and
        // each reconnects what it lands on.
        const at = state().document.positions.get(lead)!;
        const sheet = () => companionSheet(state().document, state().runtime.runtime);
        const companions = gatherCompanions({ type: "multi", deviceIds: sorted.devices, wireIds: [], decorationIds: sorted.decorations }, lead, sheet());
        ctx.commit(() => state().deviceDrag.startDrag(lead, { x: at.x, y: at.y }));
        ctx.commit(() => {
          const placed = state().deviceDrag.updateDrag({ x: at.x + dx, y: at.y + dy });
          if (placed && companions) moveCompanions(companions, placed.x - at.x, placed.y - at.y, sheet());
        });
        ctx.commit(() => {
          state().deviceDrag.endDrag();
          for (const deviceId of sorted.devices) state().document.autoConnectWiresToDevice(deviceId);
        });
      } else {
        for (const decorationId of sorted.decorations) {
          const decoration = state().document.decorations.get(decorationId)!;
          ctx.commit(() => state().document.updateDecoration(decorationId, translateDecoration(decoration, dx, dy)));
        }
      }
      return {
        moved: [
          ...sorted.devices.map((deviceId) => ({ id: deviceId, ...state().document.positions.get(deviceId)! })),
          ...sorted.decorations.map((decorationId) => ({ id: decorationId })),
        ],
      };
    },

    logic_arrange: async ({ op, ids }, ctx) => {
      requireEdit(state());
      const sorted = sortIds(ids, state().document);
      const decorationOnly = ["lock", "unlock", "to_front", "forward", "backward", "to_back"].includes(op);
      if (decorationOnly) {
        if (sorted.devices.length || sorted.wires.length || sorted.junctions.length) throw new AgentToolError("invalid-input", `${op} takes decorations only.`);
        for (const id of sorted.decorations) {
          const document = state().document;
          ctx.commit(() => {
            if (op === "lock" || op === "unlock") document.updateDecoration(id, { locked: op === "lock" });
            else if (op === "to_front") document.bringDecorationToFront(id);
            else if (op === "forward") document.bringDecorationForward(id);
            else if (op === "backward") document.sendDecorationBackward(id);
            else document.sendDecorationToBack(id);
          });
        }
        return { [op]: ids };
      }
      // The toolbar acts on the selection.
      ctx.commit(() => state().selection.setSelection(selectionFor(sorted)));
      const before = new Set([...state().document.positions.keys(), ...state().document.decorations.keys()]);
      const result = ctx.commit(() => {
        const actions = state().actions;
        if (op === "rotate_cw" || op === "rotate_ccw") actions.rotateSelected(op === "rotate_cw" ? "cw" : "ccw");
        else if (op === "flip_horizontal" || op === "flip_vertical") actions.flipSelected(op === "flip_horizontal" ? "horizontal" : "vertical");
        else if (op.startsWith("align_")) actions.alignSelected(op.slice(6) as "left" | "center" | "right" | "top" | "middle" | "bottom");
        else if (op.startsWith("distribute_")) actions.distributeSelected(op.slice(11) as "horizontal" | "vertical");
        else if (op === "duplicate") return actions.duplicateSelected();
        else if (op === "group") return actions.createGroup();
        else actions.ungroupSelected();
        return null;
      });
      await settled(ctx);
      if (op === "duplicate") {
        const added = [...state().document.positions.keys(), ...state().document.decorations.keys()].filter((id) => !before.has(id));
        return { duplicated: ids, created: added };
      }
      if (op === "group") {
        if (!result) throw new AgentToolError("invalid-input", "A group needs at least two items.");
        return { group: result };
      }
      return { [op]: ids };
    },

    logic_select: ({ ids }, ctx) => {
      const { document } = state();
      const sorted = sortIds(ids, document);
      // As a click does: a member of a group takes the whole group.
      for (const id of [...sorted.devices, ...sorted.decorations]) {
        const groupId = document.getGroupForItem(id);
        const group = groupId === null ? undefined : document.groups.get(groupId);
        if (!group) continue;
        for (const deviceId of group.deviceIds) if (!sorted.devices.includes(deviceId)) sorted.devices.push(deviceId);
        for (const decorationId of group.decorationIds) if (!sorted.decorations.includes(decorationId)) sorted.decorations.push(decorationId);
      }
      const target = ids.length === 0 ? null : selectionFor(sorted);
      ctx.commit(() => state().selection.setSelection(target));
      return { selected: selectedIds(state().selection.selection) };
    },

    logic_configure_device: ({ device, config, pinOptions }, ctx) => {
      requireEdit(state());
      const deviceId = device as DeviceId;
      if (!state().document.positions.has(deviceId)) throw noDevice(device);
      for (const { pin } of pinOptions ?? []) pinOf(device, pin);
      let detachedWires: WireId[] = [];
      if (config?.length) ctx.commit(() => (detachedWires = applyConfig(state(), deviceId, config)));
      for (const { pin, option, value } of pinOptions ?? []) {
        ctx.commit(() => state().runtime.runtime.setPinConfigOption(deviceId, pin, option, value));
      }
      const runtime = state().runtime.runtime.runtime;
      const configured = runtime.getDevice(deviceId)!;
      const problem = subSheetProblem(configured);
      return {
        device,
        config: Object.fromEntries(configured.context.config) as Record<string, unknown>,
        pinConfig: runtime.getDevicePinConfigs(deviceId),
        // Wires on a pin the device no longer has: still drawn, with that end loose.
        ...(detachedWires.length > 0 && { detachedWires }),
        // A sub-sheet that gives the device no circuit: every output of it is Invalid, and this is why.
        ...(problem && { problem }),
      };
    },

    logic_add_decoration: async ({ kind, x, y, x2, y2, width, height, radius, text, fontSize, image, style }, ctx) => {
      requireEdit(state());
      const imageData = image ? (await pictureFrom(image)).imageData : undefined;
      const decoration = decorationFromInput({ kind, x, y, x2, y2, width, height, radius, text, fontSize }, { ...state().document.defaultDecorationStyle, ...style }, imageData);
      const id = ctx.commit(() => state().document.addDecoration(decoration));
      return { id };
    },

    logic_edit_decoration: async ({ id, style, properties, text, fontSize, image, addPoint, removePoint }, ctx) => {
      requireEdit(state());
      const decorationId = sortIds([id], state().document).decorations[0];
      if (!decorationId) throw new AgentToolError("invalid-input", `${id} is not a decoration.`);
      const decoration = state().document.decorations.get(decorationId)!;
      if ((text !== undefined || fontSize !== undefined) && decoration.type !== "text") throw new AgentToolError("invalid-input", "Only text has text and a font size.");
      if ((addPoint || removePoint !== undefined) && decoration.type !== "bezier") throw new AgentToolError("invalid-input", "Only a bezier has points.");
      if (image && decoration.type !== "image") throw new AgentToolError("invalid-input", "Only an image frame holds a picture.");
      // Read before anything is set, so that one field out of place changes nothing.
      const changes = properties ? decorationPropertyChanges(decoration, properties) : {};
      const picture = image ? await pictureFrom(image) : undefined;
      if (style) ctx.commit(() => state().document.updateDecorationStyle(decorationId, style));
      // As the panel's fields: the decoration is changed in place, and keeps its id, its place in the stack, its lock and its group.
      if (Object.keys(changes).length > 0) ctx.commit(() => state().document.updateDecoration(decorationId, changes));
      if (picture) ctx.commit(() => state().document.updateDecoration(decorationId, { imageData: picture.imageData, filename: picture.name }));
      if (text !== undefined || fontSize !== undefined) {
        ctx.commit(() => state().document.updateDecoration(decorationId, { ...(text !== undefined ? { text } : {}), ...(fontSize !== undefined ? { fontSize } : {}) }));
      }
      if (addPoint) ctx.commit(() => state().document.addBezierPoint(decorationId, addPoint));
      if (removePoint !== undefined) ctx.commit(() => state().document.removeBezierPoint(decorationId, removePoint));
      return state().document.decorations.get(decorationId);
    },

    logic_use_clipboard: async ({ op, ids }, ctx) => {
      requireEdit(state());
      if (op === "paste") {
        if (!state().actions.canPaste) throw new AgentToolError("conflict", "Nothing has been copied.");
        ctx.commit(() => state().actions.paste());
        await settled(ctx);
        return { pasted: selectedIds(state().selection.selection) };
      }
      if (!ids?.length) throw new AgentToolError("invalid-input", `${op} needs ids.`);
      ctx.commit(() => state().selection.setSelection(selectionFor(sortIds(ids, state().document))));
      ctx.commit(() => (op === "copy" ? state().actions.copy() : state().actions.cut()));
      await settled(ctx);
      return { [op === "copy" ? "copied" : "cut"]: ids };
    },

    logic_edit_history: async ({ op }, ctx) => {
      requireEdit(state());
      const can = op === "undo" ? state().file.canUndo : state().file.canRedo;
      if (!can) throw new AgentToolError("conflict", `There is nothing to ${op}.`);
      ctx.commit(() => (op === "undo" ? state().file.undo() : state().file.redo()));
      await settled(ctx);
      return { [op === "undo" ? "undone" : "redone"]: true, canUndo: state().file.canUndo, canRedo: state().file.canRedo };
    },

    logic_new_schematic: {
      run: (_input, ctx) => {
        ctx.commit(() => state().file.newSchematic());
        return { cleared: true };
      },
      // As New on the page: only work that is in no file is worth asking about.
      needsConfirm: () => state().file.isDirty,
    },

    logic_recover: {
      run: ({ action }, ctx) => {
        if (!waiting.current.available) throw new AgentToolError("conflict", "No sheet from a previous visit is waiting to be recovered.");
        ctx.commit(() => (action === "recover" ? waiting.current.recover() : waiting.current.discard()));
        return { action };
      },
      needsConfirm: () => waiting.current.available,
    },

    logic_open_file: {
      run: async ({ file }, ctx) => {
        const strip = files.current;
        const inFiles = strip && file.path !== undefined && file.base64 === undefined && file.text === undefined ? (await getFileSystem()).stat(file.path) : null;
        let name: string;
        let result: LoadResult;
        let takenAs: string | null = null;
        // Only a schematic in Files is taken as the sheet's file. Any other file is read as a sheet that
        // belongs to none: taken as the file, a save would write a schematic into somebody's document.
        if (strip && inFiles && (inFiles.kind !== "file" || isSchematicFile(inFiles))) {
          // As the strip's Open: the file is the sheet's, and a save writes it back.
          const opened = await strip.open(inFiles.path).catch((error: unknown) => {
            if (error instanceof NotASchematicFile) throw new AgentToolError("invalid-input", error.message);
            throw error;
          });
          name = file.name ?? opened.node.name;
          result = opened.result;
          if (opened.taken) takenAs = opened.node.path;
        } else {
          const read = await readFileArgument(file);
          name = read.name;
          result = await state().file.loadSchematic(asFile(read, "application/json"));
        }
        const failure = loadFailureNotice(result);
        if (failure) {
          ctx.commit(() => state().file.showNotice(failure));
          throw new AgentToolError("invalid-input", noticeText(failure)!);
        }
        // As the page's Open: what the user should know of the file is said on the sheet.
        const told = loadSuccessNotice(result);
        if (told) ctx.commit(() => state().file.showNotice(told));
        await ctx.waitFor(() => !state().document.junctionOpsPending(), { what: "the schematic to load" });
        return {
          opened: name,
          // The file in Files the sheet now belongs to, where it was opened from one.
          file: takenAs,
          // A snapshot carries its devices' state; an older format was brought up to date.
          ...(result.ok && { kind: result.kind, ...(result.migratedFrom !== undefined && { migratedFrom: result.migratedFrom }) }),
          devices: state().document.positions.size,
          wires: state().document.wires.size,
        };
      },
      needsConfirm: () => state().file.isDirty,
    },

    logic_save_file: (input, ctx) => saveFileOutput(() => state().file, input, ctx),

    logic_save_schematic: {
      // Asked about whenever it writes over a file: Files has no undo and keeps no earlier version,
      // and no file is the agent's own to write over unasked. Nor is a sheet with no unsaved work
      // a file that holds what a save writes: one of an older format is written in the current one.
      // A new file writes over nothing.
      needsConfirm: ({ path }) => path === undefined && Boolean(files.current?.node()),
      confirmation: () => {
        const node = files.current?.node();
        return node ? { ...SAVE_OVER_SCHEMATIC_FILE, message: `${quoteName(node.path)} in Files is replaced by the sheet. Files keeps no earlier version of it.` } : undefined;
      },
      run: async ({ path }) => {
        const strip = files.current;
        if (!strip) throw new AgentToolError("conflict", "The sheet has no file strip on this page.");
        if (path === undefined) {
          // Save: to the file the sheet belongs to, where there is one to write.
          const node = strip.node();
          if (!node) throw new AgentToolError("conflict", "The sheet has no file in Files yet; give a path to save it under, as Save As does.");
          if (node.locked || node.readOnly) throw new VfsError("LOCKED", `"${node.path}" is locked.`, node.path);
          const written = await strip.save(null);
          if (!written) throw new AgentToolError("failed", "The file could not be saved.");
          return { path: written.path, name: written.name };
        }
        // Save As: a new file, and never over another. The path is checked as the dialog checks a name and a folder.
        const written = await strip.save(newFileTarget(await getFileSystem(), path, LOGIC_SCHEMATIC_TYPE_ID));
        if (!written) throw new AgentToolError("failed", "The file could not be saved.");
        return { path: written.path, name: written.name };
      },
    },

    logic_export_image: async ({ format, padding, scale, pageSize, pixelsPerMm, download, offset, limit }) => {
      let file: { blob: Blob; name: string };
      try {
        file = await buildExport({ format, padding, scale, pageSize, pixelsPerMm });
      } catch (error) {
        throw new AgentToolError("conflict", errorMessage(error));
      }
      if (format === "svg" && !download) return textOutput(await file.blob.text(), { name: file.name, type: "image/svg+xml", offset, limit });
      return fileOutput(new Uint8Array(await file.blob.arrayBuffer()), { name: file.name, type: file.blob.type, download });
    },

    logic_set_view: ({ zoom, zoomPercent, mouseMode, touchSelect, highlight }, ctx) => {
      const viewport = viewportRef.current;
      if ((zoom || zoomPercent !== undefined) && !viewport) throw new AgentToolError("conflict", "The sheet is not on screen.");
      ctx.commit(() => {
        if (zoom === "in") viewport!.zoomIn();
        else if (zoom === "out") viewport!.zoomOut();
        else if (zoom === "fit") viewport!.fitToContent();
        if (zoomPercent !== undefined) viewport!.zoomTo(zoomPercent / 100);
        if (mouseMode) state().mode.setEditMouseMode(mouseMode);
        if (touchSelect !== undefined) state().mode.setTouchSelectMode(touchSelect);
      });
      if (highlight) {
        const pin = pinOf(highlight.device, highlight.pin);
        ctx.commit(() => state().selection.setHighlightedPin(pin));
      }
      return { zoomPercent: Math.round((viewportRef.current?.scale() ?? 1) * 100), mouseMode: state().mode.editMouseMode, touchSelect: state().mode.touchSelectMode };
    },
  });
}
