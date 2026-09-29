import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";

/** Trace colours of the SDS1000X-E: C1 yellow, C2 pink, C3 cyan, C4 green. */
const CHANNEL_COLORS: Record<string, Rgba> = { C1: [242, 227, 59, 1], C2: [242, 85, 201, 1], C3: [55, 199, 240, 1], C4: [70, 224, 90, 1] };

export function channelColor(name: string): Rgba {
  return CHANNEL_COLORS[name] ?? [229, 229, 229, 1];
}
