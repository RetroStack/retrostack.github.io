/**
 * Every Assembly IDE feature, and the agent tool that serves it.
 *
 * The shortcut table, the page's registered actions, the worker protocol and
 * the panels are catalogues the compiler sees: one added fails typecheck here
 * until it is mapped. The toolbar, menus, dialogs and the panels' own
 * controls are listed by hand.
 *
 * @module tools/ide/lib/agent/ide/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/ide/lib/agent/ide/specs";
import type { WorkerCommand } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { PANELS } from "@/tools/ide/lib/default-layout";
import type { IdeShortcutId } from "@/tools/ide/lib/shortcuts";
import type { useActionsStore } from "@/tools/ide/store/actions-store";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type ActionName = Exclude<keyof ReturnType<typeof useActionsStore.getState>, "register" | "unregister">;
type PanelId = (typeof PANELS)[keyof typeof PANELS]["id"];

const SHORTCUTS: AgentCoverageMap<IdeShortcutId, ToolName> = {
  assemble: { tool: "ide_build" },
  buildAndRun: { tool: "ide_build", op: "run" },
  saveSource: { tool: "ide_manage_source", op: "save" },
  downloadSource: { tool: "ide_export_file", op: "source" },
  downloadBinary: { tool: "ide_export_file", op: "binary" },
  runPause: { tool: "ide_control", op: "run" },
  stepOver: { tool: "ide_control", op: "step_over" },
  stepInto: { tool: "ide_control", op: "step" },
  stepOut: { tool: "ide_control", op: "step_out" },
  help: { excluded: "the shortcut sheet; agents read the tools' descriptions instead" },
  terminalTab: { tool: "ide_type_keys", op: "terminal" },
};

const ACTIONS: AgentCoverageMap<ActionName, ToolName> = {
  onAssemble: { tool: "ide_build" },
  onRun: { tool: "ide_control", op: "run" },
  onPause: { tool: "ide_control", op: "pause" },
  onStep: { tool: "ide_control", op: "step" },
  onStepOver: { tool: "ide_control", op: "step_over" },
  onStepOut: { tool: "ide_control", op: "step_out" },
  onMachineReset: { tool: "ide_control", op: "reset" },
  onPowerToggle: { tool: "ide_control", op: "power" },
  onBuildAndRun: { tool: "ide_build", op: "run" },
  onSaveSource: { tool: "ide_manage_source", op: "save" },
  onShowShortcuts: { excluded: "opens the sheet of keyboard shortcuts; agents read the tools' descriptions instead" },
  onTypeText: { tool: "ide_type_keys" },
  onCassetteRecord: { tool: "ide_use_cassette", op: "record" },
  onCassetteEject: { tool: "ide_use_cassette", op: "eject" },
  onDiskLoad: { tool: "ide_use_disk", op: "load" },
  onDiskEject: { tool: "ide_use_disk", op: "eject" },
  onDiskSave: { tool: "ide_use_disk", op: "save" },
  send: { excluded: "the raw channel to the worker; every command it carries is mapped under WORKER_COMMANDS" },
  request: { excluded: "the same channel for a command the worker answers; each such command is mapped under WORKER_COMMANDS" },
};

const WORKER_COMMANDS: AgentCoverageMap<WorkerCommand["type"], ToolName> = {
  loadMachine: { tool: "ide_switch_machine" },
  loadProgram: { tool: "ide_build" },
  loadRom: { tool: "ide_load_rom" },
  start: { tool: "ide_control", op: "run" },
  pause: { tool: "ide_control", op: "pause" },
  step: { tool: "ide_control", op: "step" },
  stepOver: { tool: "ide_control", op: "step_over" },
  stepOut: { tool: "ide_control", op: "step_out" },
  reset: { tool: "ide_control", op: "power" },
  nmi: { tool: "ide_control", op: "reset" },
  cpuReset: { tool: "ide_control", op: "reset" },
  setBreakpoints: { tool: "ide_edit_breakpoints" },
  readMemory: { tool: "ide_read_memory" },
  writeMemory: { excluded: "the IDE writes memory through debugWriteMemory, which ignores ROM protection; nothing sends this" },
  debugWriteMemory: { tool: "ide_write_memory" },
  getMemoryMap: { tool: "ide_get_debugger" },
  getAddressSpaces: { tool: "ide_get_state" },
  keyDown: { tool: "ide_type_keys" },
  keyUp: { tool: "ide_type_keys" },
  frontPanel: { tool: "ide_type_keys" },
  releaseAllKeys: { excluded: "the page lets go of held keys when the window loses focus; ide_type_keys releases each key it presses" },
  getDisassembly: { tool: "ide_disassemble" },
  getStack: { tool: "ide_get_debugger" },
  setThrottle: { tool: "ide_set_settings", op: "turbo" },
  setLiveDebugInfo: { tool: "ide_set_settings", op: "trackPC" },
  setExecutionLog: { tool: "ide_set_settings", op: "executionLog" },
  refreshDebugInfo: { excluded: "refreshes what the debugger panels show; the agent's read tools ask the worker directly" },
  cassetteLoad: { tool: "ide_use_cassette", op: "load" },
  cassetteRecord: { tool: "ide_use_cassette", op: "record" },
  cassetteStop: { tool: "ide_use_cassette", op: "stop" },
  cassetteRewind: { tool: "ide_use_cassette", op: "rewind" },
  cassetteEject: { tool: "ide_use_cassette", op: "eject" },
  diskLoad: { tool: "ide_use_disk", op: "load" },
  diskEject: { tool: "ide_use_disk", op: "eject" },
  diskSave: { tool: "ide_use_disk", op: "save" },
  screenCapture: { tool: "ide_print_screen" },
  joystickState: { tool: "ide_set_joystick" },
  waferLoad: { tool: "ide_use_wafer", op: "load" },
  waferBlank: { tool: "ide_use_wafer", op: "new" },
  waferEject: { tool: "ide_use_wafer", op: "eject" },
  waferSave: { tool: "ide_use_wafer", op: "save" },
  connectPorts: { tool: "ide_configure_machine", op: "peripherals" },
  disconnectPort: { excluded: "no part of the IDE disconnects a port; a peripheral taken out goes with its ports" },
  getAvailablePorts: { excluded: "no part of the IDE asks for the ports; peripherals declare their own wiring" },
  getPortConnections: { excluded: "no part of the IDE asks for the connections; peripherals declare their own wiring" },
  addComponent: { tool: "ide_configure_machine", op: "peripherals" },
  removeComponent: { tool: "ide_configure_machine", op: "peripherals" },
  serialInput: { tool: "ide_type_keys" },
  loadBasicProgram: { tool: "ide_build" },
  stepBasicLine: { tool: "ide_control", op: "step_basic_line" },
  setBasicBreakpoints: { tool: "ide_edit_breakpoints", op: "kind basic_line" },
  readBasicVariables: { tool: "ide_get_debugger" },
  evalWatchExpressions: { tool: "ide_evaluate" },
  writeRegister: { tool: "ide_set_register" },
  searchMemory: { tool: "ide_search_memory" },
  setWatchpoints: { tool: "ide_edit_breakpoints", op: "watchpoint" },
  saveState: { tool: "ide_save_state" },
  loadState: { tool: "ide_load_state" },
  listStates: { tool: "ide_get_reference", op: "states" },
  deleteState: { tool: "ide_delete_state" },
  restoreStates: { excluded: "the page hands a machine's kept states back to it when it loads; ide_get_reference with kind states lists them" },
};

const PANEL_CONTENT: AgentCoverageMap<PanelId, ToolName> = {
  editor: { tool: "ide_write_source" },
  problems: { tool: "ide_get_build" },
  "emulator-display": { tool: "ide_read_output", op: "screen" },
  "config-panel": { tool: "ide_configure_machine" },
  registers: { tool: "ide_get_state" },
  disassembly: { tool: "ide_disassemble" },
  stack: { tool: "ide_get_debugger" },
  breakpoints: { tool: "ide_edit_breakpoints" },
  memory: { tool: "ide_read_memory" },
  "execution-log": { tool: "ide_get_trace", op: "log" },
  "cassette-deck": { tool: "ide_use_cassette" },
  "floppy-drives": { tool: "ide_use_disk" },
  terminal: { tool: "ide_read_output", op: "terminal" },
  "basic-debug": { tool: "ide_get_debugger" },
  "basic-vars": { tool: "ide_get_debugger" },
  "basic-output": { tool: "ide_read_output", op: "basic_output" },
  watch: { tool: "ide_edit_watches" },
  profiler: { tool: "ide_get_trace", op: "profile" },
  "project-tree": { tool: "ide_manage_project" },
  "call-stack": { tool: "ide_get_debugger" },
  "instruction-explorer": { tool: "ide_get_reference", op: "instructions" },
  "keyboard-map": { excluded: "draws the user's own keyboard, the keys of it the machine takes and the ones held now; an agent types through ide_type_keys, which says what was typed and what the machine has no key for" },
  tutorials: { tool: "ide_get_reference", op: "tutorials" },
  "bus-tracer": { tool: "ide_get_trace", op: "bus" },
  "interrupt-timeline": { tool: "ide_get_trace", op: "interrupts" },
};

type IdeFeature =
  // Toolbar
  | "power"
  | "machine-reset"
  | "turbo"
  | "machine-menu"
  | "build-and-run"
  | "assemble"
  | "example"
  | "save"
  | "load"
  | "share"
  // The assembly program's file in Files, in the strip under the toolbar
  | "files-open"
  | "files-save"
  | "files-save-as"
  | "files-open-file-name"
  | "files-link"
  | "settings"
  | "mode-assembly"
  | "mode-basic"
  | "emulator-panels"
  | "debug-panels"
  // Tools and View menus
  | "open-converter"
  | "export-project"
  | "import-project"
  | "save-state"
  | "load-state"
  | "add-panel"
  | "default-layout"
  | "load-layout"
  | "save-layout"
  | "delete-layout"
  | "reset-layout"
  // Settings
  | "font-size"
  | "auto-assemble"
  | "syntax"
  | "screen-scale"
  | "phosphor"
  | "crt-effects"
  | "screen-reader-text"
  | "display-preset"
  | "track-pc"
  | "execution-logging"
  // Configuration panel
  | "rom-alternative"
  | "char-rom-set"
  | "lowercase-mod"
  | "peripherals"
  // Projects
  | "project-create"
  | "project-select"
  | "project-delete"
  | "project-open-file"
  | "project-add-file"
  | "project-delete-file"
  // Dialogs
  | "load-delete-saved"
  | "example-pick"
  | "tutorial-load-code"
  | "rom-upload"
  | "rom-restore-default"
  | "rom-dialog-cancel"
  | "shortcuts-sheet"
  // Emulator
  | "screenshot"
  | "record-video"
  | "front-panel-switches"
  | "keypad-buttons"
  | "machine-keyboard"
  | "share-link-in-address-bar"
  // Debugger
  | "load-address"
  | "listing-download"
  | "basic-output-clear"
  | "cassette-download-recording"
  | "new-disk"
  | "terminal-typing"
  | "terminal-paste"
  | "terminal-copy"
  | "terminal-clear"
  | "speech-output"
  | "printer-clear"
  | "printer-print-screen"
  | "joystick-stick"
  | "wafer-load"
  | "wafer-new"
  | "wafer-download"
  | "wafer-eject"
  | "breakpoint-add"
  | "breakpoint-enable"
  | "breakpoint-condition"
  | "breakpoint-remove"
  | "watchpoints"
  | "watch-add"
  | "watch-remove"
  | "register-edit"
  | "disassembly-goto"
  | "disassembly-gutter"
  | "memory-space"
  | "memory-goto"
  | "memory-search"
  | "memory-snapshot-diff"
  | "memory-inspector"
  | "memory-edit"
  | "memory-edit-value"
  | "stack-view-toggle"
  | "basic-breakpoints"
  | "log-filter"
  | "log-csv";

const FEATURES: AgentCoverageMap<IdeFeature, ToolName> = {
  power: { tool: "ide_control", op: "power" },
  "machine-reset": { tool: "ide_control", op: "reset" },
  turbo: { tool: "ide_set_settings", op: "turbo" },
  "machine-menu": { tool: "ide_switch_machine" },
  "build-and-run": { tool: "ide_build", op: "run" },
  assemble: { tool: "ide_build" },
  example: { tool: "ide_load_example" },
  save: { tool: "ide_manage_source", op: "save" },
  load: { tool: "ide_manage_source", op: "open" },
  share: { tool: "ide_export_file", op: "share_link" },
  "files-open": { tool: "ide_write_source", op: "file.path" },
  "files-save": { tool: "ide_save_file" },
  "files-save-as": { tool: "ide_save_file", op: "path" },
  "files-open-file-name": { tool: "ide_get_state", op: "editor.file" },
  "files-link": { excluded: "A link from Files (?file=) is how a person arrives; an agent opens the same file with ide_write_source and its path" },
  settings: { tool: "ide_set_settings" },
  "mode-assembly": { tool: "ide_set_options", op: "mode" },
  "mode-basic": { tool: "ide_set_options", op: "mode" },
  "emulator-panels": { tool: "ide_set_view", op: "toggle" },
  "debug-panels": { tool: "ide_set_view", op: "toggle" },
  "open-converter": { tool: "ide_go_to" },
  "export-project": { tool: "ide_export_file", op: "project" },
  "import-project": { tool: "ide_import_project" },
  "save-state": { tool: "ide_save_state" },
  "load-state": { tool: "ide_load_state" },
  "add-panel": { tool: "ide_set_view", op: "open" },
  "default-layout": { tool: "ide_set_view", op: "layout" },
  "load-layout": { tool: "ide_set_view", op: "layout" },
  "save-layout": { tool: "ide_manage_layout", op: "save" },
  "delete-layout": { tool: "ide_manage_layout", op: "delete" },
  "reset-layout": { tool: "ide_set_view", op: "reset" },
  "font-size": { tool: "ide_set_settings", op: "fontSize" },
  "auto-assemble": { tool: "ide_set_options", op: "autoAssemble" },
  syntax: { tool: "ide_set_options", op: "syntax" },
  "screen-scale": { tool: "ide_set_settings", op: "screenScale" },
  phosphor: { tool: "ide_set_settings", op: "phosphor" },
  "crt-effects": { tool: "ide_set_settings", op: "crtEffects" },
  "screen-reader-text": { tool: "ide_set_settings", op: "screenReaderText" },
  "display-preset": { tool: "ide_set_settings", op: "preset" },
  "track-pc": { tool: "ide_set_settings", op: "trackPC" },
  "execution-logging": { tool: "ide_set_settings", op: "executionLog" },
  "rom-alternative": { tool: "ide_configure_machine", op: "rom" },
  "char-rom-set": { tool: "ide_configure_machine", op: "charRom" },
  "lowercase-mod": { tool: "ide_configure_machine", op: "lowercaseMod" },
  peripherals: { tool: "ide_configure_machine", op: "peripherals" },
  "project-create": { tool: "ide_manage_project", op: "create" },
  "project-select": { tool: "ide_manage_project", op: "select" },
  "project-delete": { tool: "ide_manage_project", op: "delete" },
  "project-open-file": { tool: "ide_manage_project", op: "open_file" },
  "project-add-file": { tool: "ide_manage_project", op: "add_file" },
  "project-delete-file": { tool: "ide_manage_project", op: "delete_file" },
  "load-delete-saved": { tool: "ide_manage_source", op: "delete" },
  "example-pick": { tool: "ide_load_example", op: "example" },
  "tutorial-load-code": { tool: "ide_load_example", op: "tutorial" },
  "rom-upload": { tool: "ide_load_rom" },
  "rom-restore-default": { tool: "ide_load_rom", op: "restoreDefault" },
  "rom-dialog-cancel": { tool: "ide_switch_machine" },
  "shortcuts-sheet": { excluded: "a sheet of keyboard shortcuts; agents read the tools' descriptions instead" },
  screenshot: { tool: "ide_export_file", op: "screenshot" },
  "record-video": { excluded: "a video of the screen in real time is for people; agents read the screen as text with ide_read_output" },
  "front-panel-switches": { tool: "ide_type_keys" },
  "keypad-buttons": { tool: "ide_type_keys" },
  "machine-keyboard": { tool: "ide_type_keys" },
  "share-link-in-address-bar": { tool: "ide_open_share_link" },
  "load-address": { tool: "ide_set_options", op: "loadAddress" },
  "listing-download": { tool: "ide_export_file", op: "listing" },
  "basic-output-clear": { tool: "ide_clear_output", op: "basic_output" },
  "cassette-download-recording": { tool: "ide_export_file", op: "cassette_recording" },
  "new-disk": { tool: "ide_use_disk", op: "new" },
  "terminal-typing": { tool: "ide_type_keys", op: "terminal" },
  "terminal-paste": { tool: "ide_type_keys", op: "terminal" },
  "terminal-copy": { tool: "ide_read_output", op: "terminal" },
  "terminal-clear": { tool: "ide_clear_output", op: "terminal" },
  // Speech is for ears: what an agent is served is the word, from the call that starts the machine, that the browser is holding it back.
  "speech-output": { tool: "ide_control", op: "run" },
  "printer-clear": { tool: "ide_clear_output", op: "printer" },
  "printer-print-screen": { tool: "ide_print_screen" },
  "joystick-stick": { tool: "ide_set_joystick" },
  "wafer-load": { tool: "ide_use_wafer", op: "load" },
  "wafer-new": { tool: "ide_use_wafer", op: "new" },
  "wafer-download": { tool: "ide_use_wafer", op: "save" },
  "wafer-eject": { tool: "ide_use_wafer", op: "eject" },
  "breakpoint-add": { tool: "ide_edit_breakpoints", op: "add" },
  "breakpoint-enable": { tool: "ide_edit_breakpoints", op: "enable" },
  "breakpoint-condition": { tool: "ide_edit_breakpoints", op: "set_condition" },
  "breakpoint-remove": { tool: "ide_edit_breakpoints", op: "remove" },
  watchpoints: { tool: "ide_edit_breakpoints", op: "watchpoint" },
  "watch-add": { tool: "ide_edit_watches", op: "add" },
  "watch-remove": { tool: "ide_edit_watches", op: "remove" },
  "register-edit": { tool: "ide_set_register" },
  "disassembly-goto": { tool: "ide_set_view", op: "disassemblyAddress" },
  "disassembly-gutter": { tool: "ide_edit_breakpoints", op: "address" },
  "memory-space": { tool: "ide_set_view", op: "memorySpace" },
  "memory-goto": { tool: "ide_set_view", op: "memoryAddress" },
  "memory-search": { tool: "ide_search_memory" },
  "memory-snapshot-diff": { excluded: "a snapshot the panel holds to colour changes; an agent compares two ide_read_memory results" },
  "memory-inspector": { tool: "ide_read_memory", op: "inspect" },
  "memory-edit": { tool: "ide_write_memory" },
  "memory-edit-value": { tool: "ide_write_memory" },
  "stack-view-toggle": { excluded: "shows the same stack bytes as bytes or words; ide_get_debugger returns the bytes and the call stack" },
  "basic-breakpoints": { tool: "ide_edit_breakpoints", op: "basic_line" },
  "log-filter": { tool: "ide_get_trace", op: "filter" },
  "log-csv": { tool: "ide_export_file", op: "log_csv" },
};

export const AGENT_COVERAGE = {
  shortcuts: SHORTCUTS,
  actions: ACTIONS,
  workerCommands: WORKER_COMMANDS,
  panels: PANEL_CONTENT,
  features: FEATURES,
};
