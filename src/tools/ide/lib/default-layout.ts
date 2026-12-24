import { IJsonModel } from "flexlayout-react";
import { ideLayoutKey } from "@/tools/ide/lib/storage/keys";

export const LAYOUT_VERSION = 4;
/** Carries the version, so builds on different layout versions read and write different keys. */
export const LAYOUT_STORAGE_KEY = ideLayoutKey(LAYOUT_VERSION);

export const PANELS = {
  EDITOR:           { id: "editor",           label: "Assembly",       debug: false },
  PROBLEMS:         { id: "problems",         label: "Output",         debug: false },
  EMULATOR_DISPLAY: { id: "emulator-display", label: "Emulator",       debug: false },
  CONFIG_PANEL:     { id: "config-panel",     label: "Configuration",  debug: false },
  REGISTERS:        { id: "registers",        label: "CPU State",      debug: true },
  DISASSEMBLY:      { id: "disassembly",      label: "Disassembly",    debug: true },
  STACK:            { id: "stack",            label: "Stack",          debug: true },
  BREAKPOINTS:      { id: "breakpoints",      label: "Breakpoints",    debug: true },
  MEMORY:           { id: "memory",           label: "Memory",         debug: true },
  EXECUTION_LOG:    { id: "execution-log",   label: "Execution Log",  debug: true },
  CASSETTE_DECK:    { id: "cassette-deck",  label: "Cassette",       debug: false },
  FLOPPY_DRIVES:    { id: "floppy-drives", label: "Floppy Drives",  debug: false },
  TERMINAL:         { id: "terminal",      label: "Terminal",       debug: false },
  BASIC_DEBUG:      { id: "basic-debug",  label: "BASIC Debug",    debug: true },
  BASIC_VARS:       { id: "basic-vars",   label: "BASIC Variables", debug: true },
  BASIC_OUTPUT:     { id: "basic-output", label: "BASIC Output",   debug: false },
  WATCH:            { id: "watch",       label: "Watch",          debug: true },
  PROFILER:         { id: "profiler",   label: "Profiler",       debug: true },
  PROJECT_TREE:     { id: "project-tree", label: "Projects",    debug: false },
  CALL_STACK:       { id: "call-stack",   label: "Call Stack",   debug: true },
  INSTRUCTION_EXPLORER: { id: "instruction-explorer", label: "Instructions", debug: false },
  KEYBOARD_MAP:     { id: "keyboard-map", label: "Keyboard Map", debug: false },
  TUTORIALS:        { id: "tutorials",   label: "Tutorials",    debug: false },
  BUS_TRACER:       { id: "bus-tracer",  label: "Bus Tracer",   debug: true },
  INTERRUPT_TIMELINE: { id: "interrupt-timeline", label: "Interrupts", debug: true },
} as const;

// Derived — backwards-compatible exports
export const PANEL_IDS = Object.fromEntries(
  Object.entries(PANELS).map(([k, v]) => [k, v.id])
) as { [K in keyof typeof PANELS]: (typeof PANELS)[K]["id"] };

export const PANEL_LABELS: Record<string, string> = Object.fromEntries(
  Object.values(PANELS).map((v) => [v.id, v.label])
);

export const DEBUG_PANEL_IDS = Object.values(PANELS)
  .filter((p) => p.debug)
  .map((p) => p.id);

export const ASSEMBLY_PANEL_IDS = [PANELS.EDITOR.id, PANELS.PROBLEMS.id];
export const BASIC_PANEL_IDS = [PANELS.BASIC_OUTPUT.id, PANELS.BASIC_DEBUG.id, PANELS.BASIC_VARS.id];

/**
 * The assembly panels that mean nothing in BASIC mode.
 *
 * The editor is shared — `editorMode` switches what it shows — so switching to
 * BASIC must not take it away. Only the assembler's Output panel is withdrawn.
 * `BASIC_PANEL_IDS` needs no equivalent: none of those three is shared.
 */
export const ASSEMBLY_ONLY_PANEL_IDS = [PANELS.PROBLEMS.id];
export const EMULATOR_PANEL_IDS = [PANELS.EMULATOR_DISPLAY.id, PANELS.CONFIG_PANEL.id, PANELS.CASSETTE_DECK.id, PANELS.FLOPPY_DRIVES.id, PANELS.TERMINAL.id];

export const ALL_PANEL_IDS = Object.values(PANELS).map((p) => p.id);

/** Panel categories for organized View menu */
export const PANEL_CATEGORIES: { label: string; ids: string[] }[] = [
  { label: "Code", ids: [PANELS.EDITOR.id, PANELS.PROBLEMS.id, PANELS.BASIC_OUTPUT.id, PANELS.PROJECT_TREE.id] },
  { label: "Emulator", ids: [PANELS.EMULATOR_DISPLAY.id, PANELS.TERMINAL.id, PANELS.CONFIG_PANEL.id, PANELS.CASSETTE_DECK.id, PANELS.FLOPPY_DRIVES.id, PANELS.KEYBOARD_MAP.id] },
  { label: "Debug", ids: [PANELS.DISASSEMBLY.id, PANELS.REGISTERS.id, PANELS.STACK.id, PANELS.CALL_STACK.id, PANELS.BREAKPOINTS.id, PANELS.WATCH.id, PANELS.MEMORY.id] },
  { label: "Analysis", ids: [PANELS.EXECUTION_LOG.id, PANELS.PROFILER.id, PANELS.BUS_TRACER.id, PANELS.INTERRUPT_TIMELINE.id, PANELS.BASIC_DEBUG.id, PANELS.BASIC_VARS.id, PANELS.INSTRUCTION_EXPLORER.id, PANELS.TUTORIALS.id] },
];

export const defaultLayoutJson: IJsonModel = {
  global: {
    tabEnableClose: true,
    tabEnableRename: false,
    tabSetEnableMaximize: true,
    tabSetEnableDrop: true,
    tabSetEnableDrag: true,
    tabSetEnableDivide: true,
    splitterSize: 4,
    splitterExtra: 4,
  },
  borders: [],
  layout: {
    type: "row",
    weight: 100,
    children: [
      // Left column: Assembly + Output
      {
        type: "row",
        weight: 35,
        children: [
          {
            type: "tabset",
            weight: 70,
            children: [
              {
                type: "tab",
                name: "Assembly",
                component: PANEL_IDS.EDITOR,
                id: PANEL_IDS.EDITOR,
              },
            ],
          },
          {
            type: "tabset",
            weight: 30,
            children: [
              {
                type: "tab",
                name: "Output",
                component: PANEL_IDS.PROBLEMS,
                id: PANEL_IDS.PROBLEMS,
              },
            ],
          },
        ],
      },
      // Center column: Emulator + Terminal (top), Config + Peripherals (bottom)
      {
        type: "row",
        weight: 35,
        children: [
          {
            type: "tabset",
            weight: 60,
            children: [
              {
                type: "tab",
                name: "Emulator",
                component: PANEL_IDS.EMULATOR_DISPLAY,
                id: PANEL_IDS.EMULATOR_DISPLAY,
              },
              {
                type: "tab",
                name: "Terminal",
                component: PANEL_IDS.TERMINAL,
                id: PANEL_IDS.TERMINAL,
              },
            ],
          },
          {
            type: "tabset",
            weight: 40,
            children: [
              {
                type: "tab",
                name: "Configuration",
                component: PANEL_IDS.CONFIG_PANEL,
                id: PANEL_IDS.CONFIG_PANEL,
              },
              {
                type: "tab",
                name: "Cassette",
                component: PANEL_IDS.CASSETTE_DECK,
                id: PANEL_IDS.CASSETTE_DECK,
              },
              {
                type: "tab",
                name: "Floppy Drives",
                component: PANEL_IDS.FLOPPY_DRIVES,
                id: PANEL_IDS.FLOPPY_DRIVES,
              },
            ],
          },
        ],
      },
      // Right column: Debug panels
      {
        type: "row",
        weight: 30,
        children: [
          {
            type: "tabset",
            weight: 40,
            children: [
              {
                type: "tab",
                name: "Disassembly",
                component: PANEL_IDS.DISASSEMBLY,
                id: PANEL_IDS.DISASSEMBLY,
              },
              {
                type: "tab",
                name: "CPU State",
                component: PANEL_IDS.REGISTERS,
                id: PANEL_IDS.REGISTERS,
              },
            ],
          },
          {
            type: "tabset",
            weight: 60,
            children: [
              {
                type: "tab",
                name: "Stack",
                component: PANEL_IDS.STACK,
                id: PANEL_IDS.STACK,
              },
              {
                type: "tab",
                name: "Breakpoints",
                component: PANEL_IDS.BREAKPOINTS,
                id: PANEL_IDS.BREAKPOINTS,
              },
              {
                type: "tab",
                name: "Memory",
                component: PANEL_IDS.MEMORY,
                id: PANEL_IDS.MEMORY,
              },
              {
                type: "tab",
                name: "Execution Log",
                component: PANEL_IDS.EXECUTION_LOG,
                id: PANEL_IDS.EXECUTION_LOG,
              },
              {
                type: "tab",
                name: "Watch",
                component: PANEL_IDS.WATCH,
                id: PANEL_IDS.WATCH,
              },
            ],
          },
        ],
      },
    ],
  },
};
