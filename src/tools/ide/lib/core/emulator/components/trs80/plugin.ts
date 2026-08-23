import type { HardwarePlugin } from "@/tools/ide/lib/types/hardware-plugin";
import { Trs80IO } from "./trs80-io";
import { Trs80EI } from "./trs80-ei";
import { WD1771 } from "./wd1771";
import { WD1793 } from "./wd1793";
import { Trs80UART } from "./trs80-uart";
import { trs80DiskFormats } from "./disk/formats";

const trs80Plugin: HardwarePlugin = {
  id: "trs80",
  components: [
    { type: "trs80-io", factory: (id, config) => new Trs80IO(id, config) },
    { type: "trs80-ei", factory: (id, config) => new Trs80EI(id, config) },
    { type: "wd1771", factory: (id, config) => new WD1771(id, config) },
    { type: "wd1793", factory: (id, config) => new WD1793(id, config) },
    { type: "trs80-uart", factory: (id, config) => new Trs80UART(id, config) },
  ],
  diskFormats: trs80DiskFormats,
};

export default trs80Plugin;
