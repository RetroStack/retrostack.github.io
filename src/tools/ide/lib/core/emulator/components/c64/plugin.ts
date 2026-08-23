import type { HardwarePlugin } from "@/tools/ide/lib/types/hardware-plugin";
import { C64Pla } from "./pla-6510";
import { VicIISimple } from "./vic-ii-simple";
import { CIA6526 } from "./cia-6526";
import { SIDSimple } from "./sid-simple";

const c64Plugin: HardwarePlugin = {
  id: "c64",
  components: [
    { type: "c64-pla", factory: (id, config) => new C64Pla(id, config) },
    { type: "vic-ii-simple", factory: (id, config) => new VicIISimple(id, config) },
    { type: "cia-6526", factory: (id, config) => new CIA6526(id, config) },
    { type: "sid-simple", factory: (id, config) => new SIDSimple(id, config) },
  ],
};

export default c64Plugin;
