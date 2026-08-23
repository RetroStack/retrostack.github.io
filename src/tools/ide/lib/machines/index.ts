/**
 * Machine configuration index — the SINGLE source of truth for available machines.
 * To add a new machine, add its JSON import here and it will appear everywhere.
 */

const machineLoaders: Record<string, () => Promise<{ default: unknown }>> = {
  "trs80-model1": () => import("./trs80-model1.json"),
  "trs80-model1-l1": () => import("./trs80-model1-l1.json"),
  "trs80-model1-ei": () => import("./trs80-model1-ei.json"),
  "trs80-model1-ei-dd": () => import("./trs80-model1-ei-dd.json"),
  // Was absent here while carrying a registered display adapter, so it shipped as an
  // unreachable machine: loadMachineConfig returned null for it and the emulator page
  // silently did nothing.
  "trs80-model1-diag": () => import("./trs80-model1-diag.json"),
  "mpf1": () => import("./mpf1.json"),
  "altair8800": () => import("./altair8800.json"),
  "imsai8080": () => import("./imsai8080.json"),
  "sdk85": () => import("./sdk85.json"),
  "sbc85": () => import("./sbc85.json"),
  "apple1": () => import("./apple1.json"),
  "kim1": () => import("./kim1.json"),
  "c64": () => import("./c64.json"),
  "swtpc6800": () => import("./swtpc6800.json"),
  "et3400": () => import("./et3400.json"),
};

export default machineLoaders;
