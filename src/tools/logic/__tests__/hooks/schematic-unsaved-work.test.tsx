/** @jest-environment jsdom */
/**
 * Whether the sheet holds work that is in no file.
 *
 * The schematic lives in no store: Save downloads it, and a reload or leaving
 * the page drops whatever is on the sheet. Nothing tracked whether that would
 * lose anything, so nothing could ask - and New and Open asked every time,
 * over a blank sheet as over an hour's work.
 */

import { act, renderHook } from "@testing-library/react";
import { useSchematicState } from "@/tools/logic/hooks/useSchematicState";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { buildSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import type { DeviceId, LoadResult, SchematicData } from "@/tools/logic/lib/types";

jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

/** jsdom's File has no text(); the browser's does. */
function fileWith(json: string, name = "schematic.json"): File {
  return Object.assign(new File([json], name, { type: "application/json" }), { text: () => Promise.resolve(json) });
}

/** A single AND gate at the origin: the sheet as the page opened it. */
function andGate(): SchematicData {
  const runtime = new LogicRuntime();
  const id = runtime.addDevice("AND");
  return { version: 1, runtime: runtime.serialize(), positions: new Map([[id, { x: 0, y: 0 }]]) };
}

/** A saved file holding one buffer. */
function bufferFile(): string {
  const runtime = new LogicRuntime();
  const buffer = runtime.addDevice("BUFFER");
  return JSON.stringify(
    buildSavedSchematic({
      kind: "circuit",
      runtime: runtime.serialize(),
      positions: new Map([[buffer, { x: 100, y: 0 }]]),
      wires: new Map(),
      junctions: new Map(),
      decorations: new Map(),
      groups: new Map(),
      nextWireId: 0,
      nextJunctionId: 0,
      nextDecorationId: 0,
      nextGroupId: 0,
    }),
  );
}

const GATE = "D0" as DeviceId;

function open() {
  const hook = renderHook(() => useSchematicState(andGate()));
  const edit = () => act(() => hook.result.current.document.setDevicePosition(GATE, { x: 40, y: 40 }));
  return { ...hook, edit };
}

describe("the schematic's unsaved work", () => {
  it("has none as opened", () => {
    const { result } = open();

    expect(result.current.file.isDirty).toBe(false);
  });

  it("has some after an edit, and none again once it is saved", () => {
    const { result, edit } = open();

    edit();
    expect(result.current.file.isDirty).toBe(true);

    act(() => result.current.file.saveSchematic());
    expect(result.current.file.isDirty).toBe(false);
  });

  it("counts a snapshot as saved too: it holds the whole circuit", () => {
    const { result, edit } = open();
    edit();

    act(() => result.current.file.saveSchematic({ includeState: true }));

    expect(result.current.file.isDirty).toBe(false);
  });

  it("has some again after the next edit", () => {
    const { result, edit } = open();
    edit();
    act(() => result.current.file.saveSchematic());

    act(() => result.current.document.setDevicePosition(GATE, { x: 80, y: 80 }));

    expect(result.current.file.isDirty).toBe(true);
  });

  it("has none on the new sheet that New makes", () => {
    const { result, edit } = open();
    edit();

    act(() => result.current.file.newSchematic());

    expect(result.current.file.isDirty).toBe(false);
    expect(result.current.document.positions.size).toBe(0);
  });

  it("has none in a file that was just opened: the file is the copy", async () => {
    const { result, edit } = open();
    edit();

    let outcome: LoadResult | undefined;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileWith(bufferFile()));
    });

    expect(outcome).toMatchObject({ ok: true });
    expect(result.current.file.isDirty).toBe(false);
  });

  it("still has it when a file was refused: the sheet was not replaced", async () => {
    const { result, edit } = open();
    edit();

    await act(async () => {
      await result.current.file.loadSchematic(fileWith('{"not":"a schematic"}', "junk.json"));
    });

    expect(result.current.file.isDirty).toBe(true);
    // And a refused file must not make the next edit look saved.
    act(() => result.current.document.setDevicePosition(GATE, { x: 80, y: 80 }));
    expect(result.current.file.isDirty).toBe(true);
  });

  it("has some after undoing an Open back to the sheet that was never saved", async () => {
    jest.useFakeTimers();
    try {
      const { result, edit } = open();
      edit();
      // Let the edit become an undo step before the file replaces the sheet.
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      await act(async () => {
        await result.current.file.loadSchematic(fileWith(bufferFile()));
      });
      expect(result.current.file.isDirty).toBe(false);

      act(() => result.current.file.undo());

      expect(result.current.document.positions.get(GATE)).toMatchObject({ x: 40, y: 40 });
      expect(result.current.file.isDirty).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it("can be told the sheet went to a file by another road", () => {
    // The agent's save hands the user a download without going through Save.
    const { result, edit } = open();
    edit();

    act(() => result.current.file.markSaved());

    expect(result.current.file.isDirty).toBe(false);
  });
});
