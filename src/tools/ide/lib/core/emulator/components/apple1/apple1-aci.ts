import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { CassetteTape } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { apple1Encode, apple1Decode } from "./apple1-encoding";

/**
 * Apple 1 ACI (Apple Cassette Interface) — memory-mapped cassette I/O.
 *
 * Memory map ($C000–$C0FF):
 *   $C000–$C0FF  Any access, read or write, toggles the output flip-flop.
 *   $C000–$C07F  Output only. A read returns the toggled level in bit 7.
 *   $C080–$C0FF  TAPEIN — a read returns the tape input level in bit 7.
 *
 * The ACI ROM at $C100–$C1FF uses these addresses for FSK tape I/O. It
 * writes with `LDY $C000,X` while X runs through every value, so it counts
 * on the upper half toggling too: when only $C000–$C07F did, half of each
 * 256 phases of its header went unrecorded, and so did the second phase of
 * its start bit. (The card as MAME's a1cassette.cpp describes it: "Any
 * access here toggles the output signal.")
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
    ({ start: this.start, size: this.size } = parseComponentRange(config, { size: 0x100 }));
    this.clockHz = (config.clockHz as number) ?? 1022727;
  }

  get mode() { return this.tape.mode; }
  get tStateCounter() { return this.tape.tStateCounter; }

  /** What a read would give, with nothing changed by it: for a debugger looking at the register. */
  peek(address: number): number | undefined {
    return this.read(address, true);
  }

  read(address: number, quiet = false): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    // A look flips nothing, and puts no edge on a tape being recorded. It
    // shows the level a read would flip the output to.
    if (!quiet) this.flip();
    // $C080–$C0FF: TAPEIN, the tape input level in bit 7.
    const level = offset < 0x80 ? this.flipLevel !== quiet : this.tape.getInputLevel();
    return level ? 0x80 : 0x00;
  }

  /** Any access to the card toggles its output flip-flop. */
  private flip(): void {
    this.flipLevel = !this.flipLevel;
    if (this.tape.mode === "recording") {
      this.tape.recordTransition(this.flipLevel);
    }
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    // The value is ignored: a write toggles the flip-flop as a read does.
    this.flip();
    return true;
  }

  tick(tStates: number): void {
    this.tape.tick(tStates);
  }

  reset(): void {
    // The tape is left as it is: a reset does not rewind one. Zeroing its
    // clock here, and not its place on the tape, silenced it until the clock
    // had caught up - and put the rest of a recording before its beginning.
    this.flipLevel = false;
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

  // The card has no line to the deck's motor: a stopped tape starts again from its beginning.
  stop(): void {
    this.tape.stop();
  }

  rewind(): void {
    this.tape.rewind();
  }

  eject(): void {
    this.tape.eject();
  }
}
