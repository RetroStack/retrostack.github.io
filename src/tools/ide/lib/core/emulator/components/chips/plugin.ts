import type { HardwarePlugin } from "@/tools/ide/lib/types/hardware-plugin";
import { PIA6821 } from "./pia-6821";
import { PIA8255 } from "./pia-8255";
import { ACIA6850 } from "./acia-6850";
import { RIOT6530 } from "./riot-6530";
import { Chip8155 } from "./chip-8155";
import { Chip8279 } from "./chip-8279";

const chipsPlugin: HardwarePlugin = {
  id: "chips",
  components: [
    { type: "pia-6821", factory: (id, config) => new PIA6821(id, config) },
    { type: "pia-8255", factory: (id, config) => new PIA8255(id, config) },
    { type: "acia-6850", factory: (id, config) => new ACIA6850(id, config) },
    { type: "riot-6530", factory: (id, config) => new RIOT6530(id, config) },
    { type: "chip-8155", factory: (id, config) => new Chip8155(id, config) },
    { type: "chip-8279", factory: (id, config) => new Chip8279(id, config) },
  ],
};

export default chipsPlugin;
