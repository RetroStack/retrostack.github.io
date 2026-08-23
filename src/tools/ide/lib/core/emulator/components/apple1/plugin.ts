import type { HardwarePlugin } from "@/tools/ide/lib/types/hardware-plugin";
import { Apple1IO } from "./apple1-io";
import { Apple1ACI } from "./apple1-aci";

const apple1Plugin: HardwarePlugin = {
  id: "apple1",
  components: [
    { type: "apple1-io", factory: (id, config) => new Apple1IO(id, config) },
    { type: "apple1-aci", factory: (id, config) => new Apple1ACI(id, config) },
  ],
};

export default apple1Plugin;
