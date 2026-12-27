/**
 * The Logic Simulator's recovery copy.
 *
 * The editor kept a sheet nowhere but on the page: a crash, or a tab closed
 * past the browser's warning, lost it. A copy of unsaved work is now written
 * to the browser's storage, and the next visit offers it.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, render } from "@testing-library/react";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { DEFAULT_AUTO_SAVE_INTERVAL } from "@/core/hooks/useAutoSaveBase";
import { useSchematicAutoSave, type UseSchematicAutoSaveReturn } from "@/tools/logic/hooks/useSchematicAutoSave";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDebug, useSchematicDocument, useSchematicFile, useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import { LOGIC_STORAGE_KEY_AUTOSAVE } from "@/tools/logic/lib/storage/keys";
import type { DeviceId, EditorNotice, SchematicData } from "@/tools/logic/lib/types";

const BLANK = (): SchematicData => ({ version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() });

interface Sheet {
  autoSave: UseSchematicAutoSaveReturn;
  /** Picks a device type to place, as a click in the catalog does. */
  pick: (type: string) => void;
  /** Puts the picked device down, as a click on the sheet does. */
  putDown: () => DeviceId;
  devices: () => string[];
  sniff: (deviceId: DeviceId, pinName: string, name: string) => void;
  sniffers: () => string[];
  isDirty: boolean;
  save: () => void;
  undo: () => void;
  notice: EditorNotice | null;
}

function Handle({ ref, kvStorage }: { ref: Ref<Sheet>; kvStorage: ReturnType<typeof createMemoryStorage> }) {
  const autoSave = useSchematicAutoSave({ kvStorage });
  const { positions } = useSchematicDocument();
  const { startDevicePlacement, completeDevicePlacement } = useSchematicInteraction();
  const { addSniffer, sniffers } = useSchematicDebug();
  const { isDirty, markSaved, undo, notice } = useSchematicFile();
  useImperativeHandle(
    ref,
    () => ({
      autoSave,
      pick: startDevicePlacement,
      putDown: () => completeDevicePlacement({ x: 100 + positions.size * 100, y: 100 })!,
      devices: () => [...positions.keys()],
      sniff: (deviceId, pinName, name) => void addSniffer({ deviceId, pinName }, name),
      sniffers: () => [...sniffers.values()].map((sniffer) => sniffer.name),
      isDirty,
      save: markSaved,
      undo,
      notice,
    }),
    [autoSave, positions, startDevicePlacement, completeDevicePlacement, addSniffer, sniffers, isDirty, markSaved, undo, notice],
  );
  return null;
}

/** A blank sheet in the editor, over the given storage. */
function open(kvStorage = createMemoryStorage()) {
  const sheet = createRef<Sheet>();
  const view = render(
    <SchematicProvider schematicData={BLANK()}>
      <Handle ref={sheet} kvStorage={kvStorage} />
    </SchematicProvider>,
  );
  const place = (type: string) => {
    let id!: DeviceId;
    // Two acts, as a click to pick a device and a click to put it down are.
    act(() => sheet.current!.pick(type));
    act(() => {
      id = sheet.current!.putDown();
    });
    return id;
  };
  return { sheet, kvStorage, place, close: view.unmount };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("the recovery copy", () => {
  it("is offered on the next visit, and puts the sheet back: the register's edit, remount, recover", () => {
    const first = open();
    first.place("AND");
    const led = first.place("LED");
    act(() => first.sheet.current!.sniff(led, "IN", "Lamp"));
    expect(first.sheet.current!.autoSave.hasRecoveryData).toBe(false);
    // The tab goes away with the work unsaved.
    first.close();

    const second = open(first.kvStorage);
    expect(second.sheet.current!.autoSave.hasRecoveryData).toBe(true);
    expect(second.sheet.current!.autoSave.lastEdited).toEqual(expect.any(Number));
    expect(second.sheet.current!.devices()).toEqual([]);

    act(() => second.sheet.current!.autoSave.recover());

    expect(second.sheet.current!.devices()).toEqual(["D0", "D1"]);
    expect(second.sheet.current!.sniffers()).toEqual(["Lamp"]);
    expect(second.sheet.current!.autoSave.hasRecoveryData).toBe(false);
    expect(second.sheet.current!.notice).toBeNull();
  });

  it("is unsaved work once recovered, and one step that Undo takes back", () => {
    const first = open();
    first.place("AND");
    first.close();
    const { sheet } = open(first.kvStorage);

    act(() => sheet.current!.autoSave.recover());
    expect(sheet.current!.isDirty).toBe(true);

    act(() => sheet.current!.undo());
    expect(sheet.current!.devices()).toEqual([]);
  });

  it("is written while the sheet has unsaved work, every half minute", () => {
    const { sheet, kvStorage, place } = open();
    expect(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).toBeNull();

    place("AND");
    act(() => void jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL + 10));

    const copy = JSON.parse(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)!);
    expect(copy).toMatchObject({ isDirty: true, document: { format: "webgal-schematic", kind: "circuit" } });
    expect(copy.document.runtime.devices.map((device: { type: string }) => device.type)).toEqual(["AND"]);
    expect(sheet.current!.autoSave.hasRecoveryData).toBe(false);
  });

  it("is deleted when the sheet is saved: there is nothing left to recover", () => {
    const { sheet, kvStorage, place } = open();
    place("AND");
    act(() => void jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL + 10));
    expect(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).not.toBeNull();

    act(() => sheet.current!.save());

    expect(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).toBeNull();
  });

  it("is not written for a sheet with nothing unsaved, and so nothing is offered", () => {
    const first = open();
    act(() => void jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL * 3));
    first.close();

    expect(first.kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).toBeNull();
    expect(open(first.kvStorage).sheet.current!.autoSave.hasRecoveryData).toBe(false);
  });

  it("is deleted by Discard, and the sheet stays as it opened", () => {
    const first = open();
    first.place("AND");
    first.close();
    const { sheet, kvStorage } = open(first.kvStorage);

    act(() => sheet.current!.autoSave.discard());

    expect(sheet.current!.autoSave.hasRecoveryData).toBe(false);
    expect(sheet.current!.devices()).toEqual([]);
    expect(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).toBeNull();
    // Nothing comes back on the visit after that.
    expect(open(kvStorage).sheet.current!.autoSave.hasRecoveryData).toBe(false);
  });

  it("stays in the browser while the question is unanswered, and after Recover until the next copy is written", () => {
    const first = open();
    first.place("AND");
    first.close();
    const { sheet, kvStorage } = open(first.kvStorage);
    const copy = kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE);

    act(() => void jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL * 2));
    expect(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).toBe(copy);

    act(() => sheet.current!.autoSave.recover());
    expect(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).not.toBeNull();
  });

  it("says so and deletes the copy when what it holds is no schematic, and leaves the sheet alone", () => {
    const kvStorage = createMemoryStorage();
    kvStorage.setItem(LOGIC_STORAGE_KEY_AUTOSAVE, JSON.stringify({ entityId: "sheet", timestamp: 1, isDirty: true, document: { format: "webgal-schematic", version: 2, kind: "circuit", runtime: { devices: "none" } } }));
    const { sheet, place } = open(kvStorage);
    expect(sheet.current!.autoSave.hasRecoveryData).toBe(true);

    act(() => sheet.current!.autoSave.recover());

    expect(sheet.current!.notice).toMatchObject({ kind: "error", title: "The unsaved changes could not be recovered" });
    expect(sheet.current!.devices()).toEqual([]);
    expect(kvStorage.getItem(LOGIC_STORAGE_KEY_AUTOSAVE)).toBeNull();
    // And the editor goes on working.
    expect(place("AND")).toBe("D0");
  });

  it("offers nothing from a copy that is not a recovery copy at all", () => {
    // The shared hook says that it passed the first one over.
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
    const kvStorage = createMemoryStorage();
    kvStorage.setItem(LOGIC_STORAGE_KEY_AUTOSAVE, "{not json");
    expect(open(kvStorage).sheet.current!.autoSave.hasRecoveryData).toBe(false);

    kvStorage.setItem(LOGIC_STORAGE_KEY_AUTOSAVE, JSON.stringify({ entityId: "sheet", timestamp: 1, isDirty: true }));
    expect(open(kvStorage).sheet.current!.autoSave.hasRecoveryData).toBe(false);
    expect(warned).toHaveBeenCalledTimes(1);
    warned.mockRestore();
  });

  it("says once that the copy is not being written, when the browser's storage refuses it", () => {
    const kvStorage = createMemoryStorage();
    const { sheet, place } = open({
      ...kvStorage,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    jest.spyOn(console, "error").mockImplementation(() => {});

    place("AND");
    act(() => void jest.advanceTimersByTime(DEFAULT_AUTO_SAVE_INTERVAL + 10));

    expect(sheet.current!.notice).toEqual({
      kind: "warning",
      title: "Recovery copy not saved",
      detail: "The recovery copy of your changes could not be written - the browser's storage may be full. Save now to keep them.",
    });
    jest.mocked(console.error).mockRestore();
  });
});
