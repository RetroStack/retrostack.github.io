import type { PeripheralOutput } from "@/tools/ide/lib/types/peripheral-port";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { playPhoneme } from "@/tools/ide/lib/votrax-audio";
import { PHONEME_DURATIONS } from "@/tools/ide/lib/core/emulator/components/peripherals/votrax-sc01";

/** Route one drained peripheral output to the store that renders it. */
export function routePeripheralOutput(output: PeripheralOutput): void {
  switch (output.kind) {
    case "printer":
      usePrinterStore.getState().appendOutput(output.bytes);
      break;
    case "phoneme":
      // Approximate SC-01 speech through Web Audio. The context is created on the first
      // phoneme, which follows the click that started the machine, so autoplay policy
      // lets it run.
      for (const p of output.phonemes) playPhoneme(p.code, p.inflection, PHONEME_DURATIONS[p.code] ?? 100);
      break;
    case "audio":
      // Orchestra-85 samples are raw DAC writes at the CPU's own rate; playing them needs
      // resampling into a streaming audio path this app does not have.
      break;
  }
}
