import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { CassetteTape } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { apple1Encode, apple1Decode } from "./apple1-encoding";

/**
 * Apple 1 ACI (Apple Cassette Interface) — memory-mapped cassette I/O.
 *
 * Memory map ($C000–$C0FF):
 *   $C000–$C07F  FLIP — read or write toggles the output flip-flop.
 *                Read returns the toggled level in bit 7.
 *   $C080–$C0FF  TAPEIN — read returns tape input level in bit 7.
 *
 * The ACI ROM at $C100–$C1FF uses these addresses for FSK tape I/O.
 */
export class Apple1ACI implements BusComponent {
  readonly id: string;
  readonly type = "apple1-aci";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  private clockHz: number;
  private tape = new CassetteTape();
  private flipLevel = false;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const start = config.start as string | number;
    this.start = typeof start === "string"
      ? parseInt(start, (start as string).startsWith("0x") ? 16 : 10)
      : (start as number);
    this.size = (config.size as number) ?? 0x100;
    this.clockHz = (config.clockHz as number) ?? 1022727;
  }

  get mode() { return this.tape.mode; }
  get tStateCounter() { return this.tape.tStateCounter; }

  read(address: number): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    if (offset < 0x80) {
      // $C000–$C07F: FLIP — toggle output flip-flop and return level
      this.flipLevel = !this.flipLevel;
      if (this.tape.mode === "recording") {
        this.tape.recordTransition(this.flipLevel);
      }
      return this.flipLevel ? 0x80 : 0x00;
    } else {
      // $C080–$C0FF: TAPEIN — read tape input level in bit 7
      return this.tape.getInputLevel() ? 0x80 : 0x00;
    }
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    if (offset < 0x80) {
      // $C000–$C07F: FLIP — toggle output flip-flop (value is ignored)
      this.flipLevel = !this.flipLevel;
      if (this.tape.mode === "recording") {
        this.tape.recordTransition(this.flipLevel);
      }
    }
    // Writes to $C080–$C0FF are ignored
    return true;
  }

  tick(tStates: number): void {
    this.tape.tick(tStates);
  }

  reset(): void {
    this.flipLevel = false;
    this.tape.tStateCounter = 0;
  }

  getState(): Record<string, unknown> {
    return {
      start: this.start,
      size: this.size,
      flipLevel: this.flipLevel,
      cassetteMode: this.tape.mode,
      cassettePosition: this.tape.tStateCounter,
      cassetteLength: this.tape.getTotalLength(),
    };
  }

  // --- Cassette API (matching TRS-80 interface for worker compatibility) ---

  loadTape(data: Uint8Array): void {
    const transitions = apple1Encode(data, this.clockHz);
    this.tape.loadTransitions(transitions);
  }

  startRecording(): void {
    this.tape.startRecording();
  }

  stopRecording(): Uint8Array {
    const transitions = this.tape.stopRecording();
    return apple1Decode(transitions, this.clockHz);
  }

  /** Load pre-encoded transitions directly (for container formats like WAV) */
  loadTransitions(transitions: import("@/tools/ide/lib/core/emulator/cassette/cassette-tape").Transition[]): void {
    this.tape.loadTransitions(transitions);
  }

  eject(): void {
    this.tape.eject();
  }
}
