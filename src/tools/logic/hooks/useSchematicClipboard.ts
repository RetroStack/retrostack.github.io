"use client";

/**
 * useSchematicClipboard
 *
 * Copy, cut and paste for the schematic editor.
 *
 * ## Why the clipboard holds values, not ids
 *
 * The obvious implementation is to remember what was selected and re-run the
 * existing `duplicateSelected` against it. That breaks the moment the user
 * copies something and then deletes it — paste would silently do nothing,
 * because the thing being duplicated is gone.
 *
 * So copy reads out everything needed to rebuild each item — a device's type,
 * position, transform, config and pin config; a decoration in full — and paste
 * builds from those. Cut is copy followed by delete, and works for the same
 * reason.
 *
 * ## What it does not carry
 *
 * Wires between copied devices are not reproduced. `duplicateSelected` has
 * always behaved this way, and copying a wire without both of its endpoints has
 * no meaning; making paste re-wire would mean deciding what to do about wires
 * that leave the selection, which is a separate design question from having a
 * clipboard at all.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Decoration,
  DecorationId,
  DeviceId,
  DevicePosition,
  SelectionTarget,
} from "@/tools/logic/lib/types";
import { translateDecoration } from "@/tools/logic/lib/decoration-geometry";

/** One device, captured well enough to rebuild it without the original. */
interface ClipboardDevice {
  type: string;
  position: DevicePosition;
  config: [string, unknown][];
  pinConfig: [string, unknown][];
}

interface ClipboardContents {
  devices: ClipboardDevice[];
  decorations: Decoration[];
}

export interface UseSchematicClipboardDeps {
  selection: SelectionTarget;
  setSelection: (target: SelectionTarget) => void;
  positions: Map<DeviceId, DevicePosition>;
  decorations: Map<DecorationId, Decoration>;
  getDevice: (id: DeviceId) => { type: string; context: { config: Map<string, unknown>; pinConfig: Map<string, unknown> } } | null | undefined;
  addDevice: (type: string) => DeviceId;
  setConfig: (id: DeviceId, key: string, value: unknown) => void;
  /** The label to give a pasted port where the one it was copied with is taken on this sheet; null where it is free. */
  labelOfItsOwn: (id: DeviceId) => string | null;
  setPinConfig: (id: DeviceId, pin: string, value: unknown) => void;
  setDevicePosition: (id: DeviceId, position: { x: number; y: number }) => void;
  setDeviceTransform: (id: DeviceId, transform: NonNullable<DevicePosition["transform"]>) => void;
  addDecoration: (decoration: Omit<Decoration, "id">) => DecorationId;
  deleteSelected: () => void;
}

export interface UseSchematicClipboardReturn {
  copy: () => void;
  cut: () => void;
  paste: () => void;
  canPaste: boolean;
}

/** How far each paste lands from the last, so repeats do not stack exactly. */
const PASTE_STEP = 20;

/** Selected device ids, whatever shape the selection takes. */
function selectedDeviceIds(selection: SelectionTarget): DeviceId[] {
  if (!selection) return [];
  if (selection.type === "device") return [selection.deviceId];
  if (selection.type === "multi") return selection.deviceIds;
  return [];
}

function selectedDecorationIds(selection: SelectionTarget): DecorationId[] {
  if (!selection) return [];
  if (selection.type === "decoration") return [selection.decorationId];
  if (selection.type === "multi") return selection.decorationIds ?? [];
  return [];
}

export function useSchematicClipboard(deps: UseSchematicClipboardDeps): UseSchematicClipboardReturn {
  const clipboard = useRef<ClipboardContents | null>(null);
  const pasteCount = useRef(0);
  const [canPaste, setCanPaste] = useState(false);

  // Read through a ref so the returned callbacks stay stable across renders —
  // they are wired to a window keydown listener, which would otherwise be torn
  // down and rebuilt on every state change. Updated in an effect rather than
  // during render: writing a ref while rendering is not safe under concurrent
  // rendering, and the callbacks only ever run from an event, which is after.
  const latest = useRef(deps);
  useEffect(() => {
    latest.current = deps;
  });

  const copy = useCallback(() => {
    const d = latest.current;
    const devices: ClipboardDevice[] = [];
    for (const id of selectedDeviceIds(d.selection)) {
      const device = d.getDevice(id);
      const position = d.positions.get(id);
      if (!device || !position) continue;
      devices.push({
        type: device.type,
        position,
        config: [...device.context.config.entries()],
        pinConfig: [...device.context.pinConfig.entries()],
      });
    }

    const decorations: Decoration[] = [];
    for (const id of selectedDecorationIds(d.selection)) {
      const decoration = d.decorations.get(id);
      if (decoration) decorations.push(decoration);
    }

    if (devices.length === 0 && decorations.length === 0) return;
    clipboard.current = { devices, decorations };
    pasteCount.current = 0;
    setCanPaste(true);
  }, []);

  const cut = useCallback(() => {
    copy();
    if (clipboard.current) latest.current.deleteSelected();
  }, [copy]);

  const paste = useCallback(() => {
    const contents = clipboard.current;
    if (!contents) return;
    const d = latest.current;

    pasteCount.current += 1;
    const offset = PASTE_STEP * pasteCount.current;

    const newDeviceIds: DeviceId[] = [];
    for (const entry of contents.devices) {
      const id = d.addDevice(entry.type);
      d.setDevicePosition(id, { x: entry.position.x + offset, y: entry.position.y + offset });
      if (entry.position.transform) d.setDeviceTransform(id, { ...entry.position.transform });
      for (const [key, value] of entry.config) d.setConfig(id, key, value);
      for (const [pin, value] of entry.pinConfig) d.setPinConfig(id, pin, value);
      // A copy came with its original's label: a pasted Truth Table Input was a second A, and one column with the first.
      const label = d.labelOfItsOwn(id);
      if (label !== null) d.setConfig(id, "label", label);
      newDeviceIds.push(id);
    }

    const newDecorationIds: DecorationId[] = [];
    for (const decoration of contents.decorations) {
      // Moved by what each kind is made of (a position, a centre, end
      // points). It was moved by `x` and `y`, which no decoration has, and
      // landed exactly on its original.
      const { id: _id, ...moved } = { ...decoration, ...translateDecoration(decoration, offset, offset) };
      newDecorationIds.push(d.addDecoration(moved));
    }

    // Select what was just pasted, so it can be moved or deleted immediately.
    if (newDeviceIds.length === 1 && newDecorationIds.length === 0) {
      d.setSelection({ type: "device", deviceId: newDeviceIds[0] });
    } else if (newDecorationIds.length === 1 && newDeviceIds.length === 0) {
      d.setSelection({ type: "decoration", decorationId: newDecorationIds[0] });
    } else if (newDeviceIds.length > 0 || newDecorationIds.length > 0) {
      d.setSelection({
        type: "multi",
        deviceIds: newDeviceIds,
        wireIds: [],
        decorationIds: newDecorationIds,
      });
    }
  }, []);

  return { copy, cut, paste, canPaste };
}
