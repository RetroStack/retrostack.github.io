/**
 * Proves the DOM test harness itself works. Everything here is infrastructure, not app
 * behaviour — if one of these fails, the reproducer tests in later commits cannot be
 * trusted either.
 */
import "@/tools/ide/testing/dom-setup";
import { render, screen } from "@testing-library/react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { saveSource, loadSource, saveRom, loadRom } from "@/tools/ide/lib/persistence";

describe("DOM harness", () => {
  it("provides a jsdom document that React can render into", () => {
    render(<div data-testid="probe">hello</div>);
    expect(screen.getByTestId("probe")).toHaveTextContent("hello");
  });

  it("provides a working localStorage, cleared between tests", () => {
    expect(localStorage.length).toBe(0);
    saveSource("trs80-model1", "; PROGRAM\n");
    expect(loadSource("trs80-model1")).toBe("; PROGRAM\n");
  });

  it("cleared the localStorage written by the previous test", () => {
    // Guards the beforeEach hook: without it, persistence tests would contaminate
    // each other and pass for the wrong reason.
    expect(loadSource("trs80-model1")).toBeNull();
  });

  it("provides IndexedDB via fake-indexeddb (jsdom has none)", async () => {
    expect(typeof indexedDB).not.toBe("undefined");
    const rom = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
    await saveRom("harness:probe", rom);
    const read = await loadRom("harness:probe");
    expect(read).toEqual(rom);
  });

  it("resets zustand stores between tests", () => {
    expect(useEditorStore.getState().machineId).toBe("trs80-model1");
    useEditorStore.getState().setMachineId("c64");
    useToastStore.getState().addToast("noise", "info");
    expect(useEditorStore.getState().machineId).toBe("c64");
  });

  it("saw the store mutation from the previous test rolled back", () => {
    // Guards resetAllStores(). Zustand stores are module singletons, so without this
    // every store-touching test would depend on execution order.
    expect(useEditorStore.getState().machineId).toBe("trs80-model1");
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
