/**
 * The selection as a set of items, and what a modifier does to it.
 */

import type { DecorationId, DeviceId, JunctionId, SelectionModifier, SelectionTarget, WireId } from "@/tools/logic/lib/types";

/** One thing that can be selected. */
export type SelectionItem = Exclude<SelectionTarget, null | { type: "multi" }>;

const keyOf = (item: SelectionItem): string => {
  if (item.type === "device") return `device:${item.deviceId}`;
  if (item.type === "wire") return `wire:${item.wireId}`;
  if (item.type === "junction") return `junction:${item.junctionId}`;
  return `decoration:${item.decorationId}`;
};

/** What a selection holds, of every kind: devices, then wires, junctions and decorations. */
export function selectionItems(selection: SelectionTarget): SelectionItem[] {
  if (!selection) return [];
  if (selection.type !== "multi") return [selection];
  return [
    ...selection.deviceIds.map((deviceId): SelectionItem => ({ type: "device", deviceId })),
    ...selection.wireIds.map((wireId): SelectionItem => ({ type: "wire", wireId })),
    ...(selection.junctionIds ?? []).map((junctionId): SelectionItem => ({ type: "junction", junctionId })),
    ...(selection.decorationIds ?? []).map((decorationId): SelectionItem => ({ type: "decoration", decorationId })),
  ];
}

/** The selection of these items: nothing, the one item, or a selection of several. */
function selectionOf(items: readonly SelectionItem[]): SelectionTarget {
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];
  const deviceIds: DeviceId[] = [];
  const wireIds: WireId[] = [];
  const junctionIds: JunctionId[] = [];
  const decorationIds: DecorationId[] = [];
  for (const item of items) {
    if (item.type === "device") deviceIds.push(item.deviceId);
    else if (item.type === "wire") wireIds.push(item.wireId);
    else if (item.type === "junction") junctionIds.push(item.junctionId);
    else decorationIds.push(item.decorationId);
  }
  return {
    type: "multi",
    deviceIds,
    wireIds,
    ...(junctionIds.length > 0 ? { junctionIds } : {}),
    ...(decorationIds.length > 0 ? { decorationIds } : {}),
  };
}

/** The modifier a click carries: in the Multi-Select mode it toggles; Shift adds, Ctrl or Cmd takes out. */
export function selectionModifierOf(keys: { shiftKey: boolean; ctrlKey: boolean; metaKey?: boolean }, multiSelectMode: boolean): SelectionModifier {
  if (multiSelectMode) return "toggle";
  if (keys.shiftKey) return "add";
  if (keys.ctrlKey || keys.metaKey) return "remove";
  return "replace";
}

/**
 * The selection after a click, a range or a rubber band on `items`: replaced
 * by them, with them added, with them taken out, or with each of them in if
 * it was out and out if it was in. Items of every kind are kept: the helpers
 * this replaces rebuilt the selection from its devices and dropped the rest.
 */
export function modifySelection(selection: SelectionTarget, items: readonly SelectionItem[], modifier: SelectionModifier): SelectionTarget {
  if (modifier === "replace") return selectionOf(items);
  const current = selectionItems(selection);
  const named = new Set(items.map(keyOf));
  const held = new Set(current.map(keyOf));
  const fresh = items.filter((item, i) => !held.has(keyOf(item)) && items.findIndex((other) => keyOf(other) === keyOf(item)) === i);
  if (modifier === "add") return fresh.length === 0 ? selection : selectionOf([...current, ...fresh]);
  const kept = current.filter((item) => !named.has(keyOf(item)));
  return selectionOf(modifier === "remove" ? kept : [...kept, ...fresh]);
}
