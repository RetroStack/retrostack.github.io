import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import type { OutputProvider, PeripheralOutput } from "@/tools/ide/lib/types/peripheral-port";

/**
 * Votrax SC-01 Speech Synthesizer emulation.
 *
 * The SC-01 accepts 6-bit phoneme codes and produces speech output.
 * For the TRS-80, it's typically connected via an I/O port.
 *
 * I/O port (configurable):
 *   Write: bits 0-5 = phoneme code (0-63), bit 6 = inflection
 *   Read:  bit 7 = busy (1 while phoneme is being spoken)
 *
 * The actual audio synthesis happens on the main thread via Web Audio API.
 * This component buffers phoneme requests and reports busy status.
 */

/** Phoneme durations in milliseconds (approximate SC-01 timing) */
export const PHONEME_DURATIONS: number[] = [
  /* 0x00 EH3 */  59, /* 0x01 EH2 */  71, /* 0x02 EH1 */  121, /* 0x03 PA0 */  47,
  /* 0x04 DT  */  47, /* 0x05 A2  */  71, /* 0x06 A1  */  103, /* 0x07 ZH  */  90,
  /* 0x08 AH2 */  71, /* 0x09 I3  */  55, /* 0x0A I2  */  80, /* 0x0B I1  */  121,
  /* 0x0C M   */  103, /* 0x0D N   */  80, /* 0x0E B   */  71, /* 0x0F V   */  71,
  /* 0x10 CH  */  71, /* 0x11 SH  */  121, /* 0x12 Z   */  71, /* 0x13 AW1 */  133,
  /* 0x14 NG  */  121, /* 0x15 AH1 */  146, /* 0x16 OO1 */  103, /* 0x17 OO  */  185,
  /* 0x18 L   */  103, /* 0x19 K   */  80, /* 0x1A J   */  47, /* 0x1B H   */  71,
  /* 0x1C G   */  71, /* 0x1D F   */  103, /* 0x1E D   */  55, /* 0x1F S   */  90,
  /* 0x20 A   */  185, /* 0x21 AY  */  185, /* 0x22 Y1  */  103, /* 0x23 UH3 */  47,
  /* 0x24 AH  */  250, /* 0x25 P   */  103, /* 0x26 O   */  185, /* 0x27 I   */  185,
  /* 0x28 U   */  185, /* 0x29 Y   */  103, /* 0x2A T   */  71, /* 0x2B R   */  103,
  /* 0x2C E   */  185, /* 0x2D W   */  80, /* 0x2E AE  */  185, /* 0x2F AE1 */  103,
  /* 0x30 AW2 */  185, /* 0x31 UH2 */  71, /* 0x32 UH1 */  103, /* 0x33 UH  */  185,
  /* 0x34 O2  */  80, /* 0x35 O1  */  121, /* 0x36 IU  */  159, /* 0x37 U1  */  159,
  /* 0x38 THV */  80, /* 0x39 TH  */  71, /* 0x3A ER  */  146, /* 0x3B EH  */  185,
  /* 0x3C E1  */  121, /* 0x3D AW  */  250, /* 0x3E PA1 */  185, /* 0x3F STOP*/ 47,
];

/** Phoneme names for debugging/display */
export const PHONEME_NAMES: string[] = [
  "EH3","EH2","EH1","PA0","DT","A2","A1","ZH","AH2","I3","I2","I1","M","N","B","V",
  "CH","SH","Z","AW1","NG","AH1","OO1","OO","L","K","J","H","G","F","D","S",
  "A","AY","Y1","UH3","AH","P","O","I","U","Y","T","R","E","W","AE","AE1",
  "AW2","UH2","UH1","UH","O2","O1","IU","U1","THV","TH","ER","EH","E1","AW","PA1","STOP",
];

export class VotraxSC01 implements BusComponent, OutputProvider {
  readonly id: string;
  readonly type = "votrax-sc01";
  readonly category = "io" as const;
  readonly ioPortRange: { start: number; end: number };

  private clockHz: number;
  private busy = false;
  private busyCyclesRemaining = 0;
  private currentPhoneme = 0;
  private inflection = false;

  /** Queue of phonemes to be spoken — drained by UI each frame */
  private phonemeQueue: { code: number; inflection: boolean }[] = [];

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const port = (config.port as number) ?? 0x00;
    this.ioPortRange = { start: port, end: port };
    this.clockHz = (config.clockHz as number) ?? 1780000;
  }

  ioRead(port: number): number | undefined {
    if (port !== this.ioPortRange.start) return undefined;
    return this.busy ? 0x80 : 0x00;
  }

  ioWrite(port: number, value: number): boolean {
    if (port !== this.ioPortRange.start) return false;

    this.currentPhoneme = value & 0x3f;
    this.inflection = !!(value & 0x40);
    this.busy = true;

    // Calculate busy duration in T-states
    const durationMs = PHONEME_DURATIONS[this.currentPhoneme] ?? 100;
    this.busyCyclesRemaining = Math.round((durationMs / 1000) * this.clockHz);

    // Queue for audio output
    this.phonemeQueue.push({
      code: this.currentPhoneme,
      inflection: this.inflection,
    });

    return true;
  }

  tick(tStates: number): void {
    if (!this.busy) return;
    this.busyCyclesRemaining -= tStates;
    if (this.busyCyclesRemaining <= 0) {
      this.busy = false;
      this.busyCyclesRemaining = 0;
    }
  }

  reset(): void {
    this.busy = false;
    this.busyCyclesRemaining = 0;
    this.currentPhoneme = 0;
    this.inflection = false;
    this.phonemeQueue = [];
  }

  getState(): Record<string, unknown> {
    return {
      busy: this.busy,
      currentPhoneme: this.currentPhoneme,
      phonemeName: PHONEME_NAMES[this.currentPhoneme],
      inflection: this.inflection,
      queueLength: this.phonemeQueue.length,
    };
  }

  /** This frame's queued phonemes; the worker drains every OutputProvider once per frame. */
  drainPeripheralOutput(): PeripheralOutput | null {
    const phonemes = this.phonemeQueue.splice(0);
    return phonemes.length > 0 ? { kind: "phoneme", phonemes } : null;
  }
}
