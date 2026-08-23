import { registerCpu } from "./registry";
import { cpuDefinition as z80 } from "./z80";
import { cpuDefinition as i8080 } from "./i8080";
import { cpuDefinition as i8085 } from "./i8085";
import { cpuDefinition as m6502, m6510CpuDefinition as m6510 } from "./m6502";
import { cpuDefinition as m6800 } from "./m6800";

let registered = false;

export function registerAllCpus(): void {
  if (registered) return;
  registered = true;

  registerCpu(z80);
  registerCpu(i8080);
  registerCpu(i8085);
  registerCpu(m6502);
  registerCpu(m6510);
  registerCpu(m6800);
}
