import type { HardwarePlugin } from "@/tools/ide/lib/types/hardware-plugin";
import { GenericRAM } from "./ram";
import { GenericROM } from "./rom";
import { VideoRAM } from "./video-ram";
import { TerminalDisplay } from "./terminal-display";
import { KeyboardMatrix } from "./keyboard-matrix";
import { AddressKeypad } from "./address-keypad";
import { SevenSegmentDisplay } from "./seven-segment";
import { FrontPanel } from "./front-panel";
import { SerialTerminal } from "./serial-terminal";
import { Speaker } from "./speaker";

const genericPlugin: HardwarePlugin = {
  id: "generic",
  components: [
    { type: "generic-ram", factory: (id, config) => new GenericRAM(id, config) },
    { type: "generic-rom", factory: (id, config) => new GenericROM(id, config) },
    { type: "video-ram", factory: (id, config) => new VideoRAM(id, config) },
    { type: "terminal-display", factory: (id, config) => new TerminalDisplay(id, config) },
    { type: "seven-segment", factory: (id, config) => new SevenSegmentDisplay(id, config) },
    { type: "serial-terminal", factory: (id, config) => new SerialTerminal(id, config) },
    { type: "keyboard-matrix", factory: (id, config) => new KeyboardMatrix(id, config) },
    { type: "address-keypad", factory: (id, config) => new AddressKeypad(id, config) },
    { type: "front-panel", factory: (id, config) => new FrontPanel(id, config) },
    { type: "speaker", factory: (id, config) => new Speaker(id, config) },
  ],
};

export default genericPlugin;
