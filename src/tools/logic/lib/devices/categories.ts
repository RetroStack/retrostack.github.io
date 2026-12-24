/**
 * What each device category is called, wherever one is named: the device
 * picker, the showcase and the Properties panel. Each of those lists the
 * categories in an order of its own; the names are these.
 *
 * The showcase's search matches a demo by its category's name, and an
 * agent's `devices_list_showcases` with it, so a name changed here changes
 * what those find.
 *
 * @module tools/logic/lib/devices/categories
 */

import type { DeviceCategory } from "@/tools/logic/lib/types";

export const DEVICE_CATEGORY_LABELS: Record<DeviceCategory, string> = {
  buffers: "Buffers",
  gates: "Logic Gates",
  sources: "Power Sources",
  generators: "Signal Generators",
  indicators: "Indicators",
  "flip-flops": "Flip-Flops & Latches",
  mux: "Multiplexers",
  passive: "Passive Components",
  switches: "Switches",
  sheet: "Sheet I/O",
  bus: "Bus",
  counters: "Counters",
  registers: "Registers",
  arithmetic: "Arithmetic",
  encoders: "Encoders/Decoders",
  memory: "Memory",
  timing: "Timing",
  displays: "Displays",
  inputs: "Inputs",
  debug: "Debug",
  "74xx": "74xx Series",
  "74xx-gates": "74xx Gates",
  "74xx-buffers": "74xx Buffers & Drivers",
  "74xx-flip-flops": "74xx Flip-Flops",
  "74xx-latches": "74xx Latches",
  "74xx-counters": "74xx Counters",
  "74xx-registers": "74xx Registers",
  "74xx-mux": "74xx Multiplexers",
  "74xx-encoders": "74xx Encoders/Decoders",
  "74xx-arithmetic": "74xx Arithmetic",
  "74xx-memory": "74xx Memory",
  "74xx-special": "74xx Special Functions",
};
