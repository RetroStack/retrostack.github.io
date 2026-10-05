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
import { useAgentTools, type AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import { pageText } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { SchematicViewport } from "@/tools/logic/components/SchematicCanvas";
import { applyDeviceConfigChange } from "@/tools/logic/hooks/apply-device-config-change";
import { useLatestSchematic, type LatestSchematic } from "@/tools/logic/hooks/useLatestSchematic";
import { LOGIC_EDIT_SPECS } from "@/tools/logic/lib/agent/logic/specs";
import {
  catalogue,
  configValue,
  describeSchematic,
  describeType,
  deviceType,
  selectedIds,
  selectionFor,
  sortIds,
} from "@/tools/logic/lib/agent/logic/describe";
import { translateDecoration } from "@/tools/logic/lib/decoration-geometry";
import type { CompositePin, DeviceId, EditorNotice, JunctionId, WireId } from "@/tools/logic/lib/types";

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

/** The config entries a call gives, applied as the Properties panel applies each. */
function applyConfig(latest: LatestSchematic, deviceId: DeviceId, entries: readonly { key: string; value: string }[]) {
  const device = latest.runtime.runtime.runtime.getDevice(deviceId);
  if (!device) throw new AgentToolError("not-found", `There is no device ${deviceId}.`);
  // Read every value first, so one bad entry changes nothing.
  const values = entries.map(({ key, value }) => [key, configValue(device.definition, device.context.config.get(key), key, value)] as const);
  for (const [key, value] of values) {
    const { document } = latest;
    applyDeviceConfigChange(latest.runtime.runtime, deviceId, key, value, { positions: document.positions, wires: document.wires, updateWirePoints: document.updateWirePoints });
  }
}

export interface LogicEditAgentToolsOptions {
  /** The canvas's zoom, once it is mounted. */
  viewportRef: RefObject<SchematicViewport | null>;
}

export function useLogicEditAgentTools({ viewportRef }: LogicEditAgentToolsOptions): void {
  const latest = useLatestSchematic();
  const state = () => latest.current;

  /** Wait until wires through junctions are connected in the runtime. */
  const settled = (ctx: AgentBindingContext) => ctx.waitFor(() => !state().document.junctionOpsPending(), { what: "the junctions to connect" });

  /** A pin on the sheet, checked against its device's layout. */
  const pinOf = (device: string, pin: string): CompositePin => {
    const layout = state().runtime.runtime.runtime.getDeviceLayout(device as DeviceId);
    if (!state().document.positions.has(device as DeviceId) || !layout) throw new AgentToolError("not-found", `There is no device ${device} on the sheet.`);
    if (!(pin in layout.pins)) throw new AgentToolError("not-found", `${device} has no pin ${pin}; its pins are ${Object.keys(layout.pins).join(", ")}.`);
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
        runtime: { tick: s.runtime.runtime.runtime.getTickCount(), queue: s.runtime.runtime.runtime.getQueueSize(), running: status.isRunning, stepping: status.isStepMode, intervalMs: status.tickInterval, hz: status.actualHz },
        canUndo: s.file.canUndo,
        canRedo: s.file.canRedo,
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
      for (const deviceId of sorted.devices) {
        const at = state().document.positions.get(deviceId)!;
        // As a drag does, from the device's own position, then reconnecting what it lands on.
        ctx.commit(() => state().deviceDrag.startDrag(deviceId, { x: at.x, y: at.y }));
        ctx.commit(() => state().deviceDrag.updateDrag({ x: at.x + dx, y: at.y + dy }));
        ctx.commit(() => {
          state().deviceDrag.endDrag();
          state().document.autoConnectWiresToDevice(deviceId);
        });
      }
      for (const decorationId of sorted.decorations) {
        const decoration = state().document.decorations.get(decorationId)!;
        if (decoration.locked) throw new AgentToolError("conflict", `${decorationId} is locked; unlock it with logic_arrange first.`);
        ctx.commit(() => state().document.updateDecoration(decorationId, translateDecoration(decoration, dx, dy)));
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
      const target = ids.length === 0 ? null : selectionFor(sortIds(ids, state().document));
      ctx.commit(() => state().selection.setSelection(target));
      return { selected: selectedIds(state().selection.selection) };
    },

    logic_configure_device: ({ device, config, pinOptions }, ctx) => {
      requireEdit(state());
      const deviceId = device as DeviceId;
      if (!state().document.positions.has(deviceId)) throw new AgentToolError("not-found", `There is no device ${device} on the sheet.`);
      for (const { pin } of pinOptions ?? []) pinOf(device, pin);
      if (config?.length) ctx.commit(() => applyConfig(state(), deviceId, config));
      for (const { pin, option, value } of pinOptions ?? []) {
        ctx.commit(() => state().runtime.runtime.setPinConfigOption(deviceId, pin, option, value));
      }
      const runtime = state().runtime.runtime.runtime;
      return { device, config: Object.fromEntries(runtime.getDevice(deviceId)!.context.config) as Record<string, unknown>, pinConfig: runtime.getDevicePinConfigs(deviceId) };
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
