import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { parseNum } from "@/tools/ide/lib/parse-num";

/** Replace {$NAME} macros in source with values from the provided map. */
export function expandMacros(source: string, vars: Record<string, string>): string {
  return source.replace(/\{\$([A-Z_][A-Z0-9_]*)\}/g, (match, name) => {
    return name in vars ? vars[name] : match;
  });
}

/** Build macro variable map from editor load address and machine config. */
export function buildMacroVars(
  loadAddress: string,
  config: MachineConfig | null,
): Record<string, string> {
  const vars: Record<string, string> = {};
  // parseNum, as the components themselves read their config: "3C00h" used to
  // be read as decimal as far as it went, and came out 0x0003.
  const hex = (v: string | number) => `0x${parseNum(v).toString(16).toUpperCase().padStart(4, "0")}`;

  vars.ORG = loadAddress;

  if (!config) return vars;

  vars.CLOCK = String(config.clockSpeedHz);

  for (const comp of config.components ?? []) {
    const c = comp.config as { start?: string | number; size?: string | number };
    if ((comp.type === "rom" || comp.type === "generic-rom") && !vars.ROMSTART) {
      vars.ROMSTART = hex(c.start ?? 0);
      vars.ROMSIZE = hex(c.size ?? 0);
    }
    if (comp.type === "generic-ram" && !vars.RAMSTART) {
      vars.RAMSTART = hex(c.start ?? 0);
      vars.RAMSIZE = hex(c.size ?? 0);
    }
    if (comp.type === "video-ram" && !vars.VIDRAM) {
      vars.VIDRAM = hex(c.start ?? 0);
      vars.VIDSIZE = hex(c.size ?? 0);
    }
  }

  return vars;
}
