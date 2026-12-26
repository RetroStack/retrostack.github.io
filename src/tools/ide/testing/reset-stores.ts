/**
 * Zustand stores are module singletons, so state written by one test leaks into the next.
 * This snapshots every store's initial state on first import and restores it between tests.
 *
 * `layout-store` is included now that its localStorage reads live behind
 * hydrateLayoutStore() rather than running when the module is imported. A test that wants
 * a saved layout seeds localStorage, calls resetLayoutHydration(), then hydrates.
 */
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useLayoutStore, resetLayoutHydration } from "@/tools/ide/store/layout-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useJoystickStore } from "@/tools/ide/store/joystick-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useWaferStore } from "@/tools/ide/store/wafer-store";

type AnyStore = {
  getState: () => unknown;
  setState: (partial: never, replace: true) => void;
};

const STORES: AnyStore[] = [
  useActionsStore,
  useCassetteStore,
  useConverterStore,
  useDebuggerStore,
  useDiskConverterStore,
  useTapeConverterStore,
  useDiskStore,
  useDisplayStore,
  useEditorStore,
  useEmulatorStore,
  useJoystickStore,
  useMachineOptionsStore,
  useLayoutStore,
  usePrinterStore,
  useProjectStore,
  useTerminalStore,
  useToastStore,
  useWaferStore,
] as unknown as AnyStore[];

// Captured once, at import time, before any test has mutated anything.
const INITIAL = STORES.map((s) => ({ ...(s.getState() as object) }));

export function resetAllStores(): void {
  STORES.forEach((store, i) => {
    store.setState({ ...INITIAL[i] } as never, true);
  });
  resetLayoutHydration();
}
