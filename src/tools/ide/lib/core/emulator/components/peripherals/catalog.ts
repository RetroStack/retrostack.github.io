/**
 * The peripherals there are: what each is, which machines it plugs into, the
 * component that is put on the bus for it, and the panel it brings.
 *
 * Data alone, and no component's class: the page lists these and the worker
 * builds them, each from its own copy of this module. The classes are in
 * `register.ts`, which only the worker's start-up imports.
 */
import type { PeripheralPlugin } from "@/tools/ide/lib/types/peripheral-plugin";

/** TRS-80 EI machine IDs that support peripherals */
const TRS80_EI_MACHINES = [
  "trs80-model1-ei",
  "trs80-model1-ei-dd",
];

/** All TRS-80 machines (including base) */
const TRS80_ALL_MACHINES = [
  "trs80-model1",
  "trs80-model1-l1",
  ...TRS80_EI_MACHINES,
];

/** Peripheral plugin definitions */
export const PERIPHERALS: PeripheralPlugin[] = [
  {
    id: "epson-mx80",
    name: "Epson MX-80 Printer",
    description: "Dot matrix line printer connected via parallel or serial port",
    compatibleMachines: TRS80_EI_MACHINES,
    category: "printer",
    component: { type: "epson-mx80", id: "printer", config: { start: "0x37E8" } },
    connections: [
      { portA: "uart:serial-0", portB: "printer:serial-in" },
    ],
    panel: { id: "printer-output", label: "Printer Output" },
  },
  {
    id: "screen-printer",
    name: "Screen Printer",
    description: "Captures video RAM contents as printable text",
    compatibleMachines: TRS80_ALL_MACHINES,
    category: "printer",
    component: { type: "screen-printer", id: "screen-printer", config: { videoRamId: "video-ram", cols: 64, rows: 16 } },
    // Its paper, and the Print Screen button that works it.
    panel: { id: "printer-output", label: "Printer Output" },
  },
  {
    id: "votrax-sc01",
    name: "Votrax SC-01 Voice Synthesizer",
    description: "64-phoneme speech synthesizer with Web Audio output",
    compatibleMachines: TRS80_EI_MACHINES,
    category: "speech",
    component: { type: "votrax-sc01", id: "votrax", config: { port: 0x00, clockHz: 1780000 } },
  },
  {
    id: "trs80-joystick",
    name: "Joystick Interface",
    description: "Alpha Products interface for an Atari-type joystick, read at port 0",
    compatibleMachines: TRS80_ALL_MACHINES,
    category: "input",
    component: { type: "trs80-joystick", id: "joystick", config: { port: 0x00 } },
    // The stick itself: buttons to hold, which a gamepad holds too.
    panel: { id: "joystick", label: "Joystick" },
  },
  {
    id: "orchestra-85",
    name: "Orchestra-85",
    description: "Two-channel 8-bit DAC stereo sound generator, at ports B5 and B9",
    compatibleMachines: TRS80_EI_MACHINES,
    category: "sound",
    // A Model I's Orchestra-85 is at B5H and B9H. It was plugged in at 75H and 79H, which are a Model III's Orchestra-90's.
    component: { type: "orchestra-85", id: "orchestra-85", config: { portLeft: 0xb5, portRight: 0xb9, clockHz: 1780000 } },
  },
  {
    id: "stringy-floppy",
    name: "Exatron Stringy Floppy",
    description: "Continuous-loop tape cartridge drive — faster than cassette",
    compatibleMachines: TRS80_EI_MACHINES,
    category: "storage",
    component: { type: "stringy-floppy", id: "stringy-floppy", config: { statusPort: 0xf8, dataPort: 0xf9, clockHz: 1780000 } },
    // The drive: the wafer it holds, and what puts one in and takes it out.
    panel: { id: "stringy-floppy", label: "Stringy Floppy" },
  },
];
