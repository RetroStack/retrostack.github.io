import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { casToTransitions, transitionsToCasFile } from "./cas-encoding";
import { CassetteTape } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/**
 * TRS-80 Model 1 Port 0xFF — cassette interface + wide character mode.
 *
 * Supports dual cassette decks (deck #1 built-in, deck #2 via Expansion Interface).
 * The active deck is selected by the EI via setCassetteSelect().
 *
 * Write bits:
 *   0 — Cassette output signal (FSK square wave)
 *   2 — Cassette motor control (1=on)
 *   3 — Wide character mode (1=enabled)
 *
 * Read bits:
 *   0–5 — Keyboard row data (return 0; keyboard is memory-mapped at 0x3800)
 *   6   — Wide mode state, inverted (~bit3)
 *   7   — Cassette input data
 */
export class Trs80IO implements BusComponent {
  readonly id: string;
  readonly type = "trs80-io";
  readonly category = "io" as const;
  readonly ioPortRange = { start: 0xff, end: 0xff };

  private clockHz: number;
  private baudRate: number;

  // Port state
  cassetteOut = false;
  motorOn = false;
  wideMode = false;

  // Dual cassette tape transports
  private tapes = [new CassetteTape(), new CassetteTape()];
  private activeDeck: 0 | 1 = 0;

  // Track previous output level to detect transitions
  private prevCassetteOut = false;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.clockHz = (config.clockHz as number) ?? 1780000;
    this.baudRate = (config.baudRate as number) ?? 500;
  }

  private get tape(): CassetteTape {
    return this.tapes[this.activeDeck];
  }

  /** Set active cassette deck (called by Trs80EI on cassette select change) */
  setCassetteSelect(deck: 0 | 1): void {
    this.activeDeck = deck;
  }

  get mode() { return this.tape.mode; }
  get tStateCounter() { return this.tape.tStateCounter; }

  ioRead(port: number): number | undefined {
    if ((port & 0xff) !== 0xff) return undefined;

    let value = 0;

    // Bits 0–5: keyboard data (return 0 — keyboard is memory-mapped)

    // Bit 6: wide mode state, inverted
    if (!this.wideMode) {
      value |= 0x40;
    }

    // Bit 7: cassette input
    if (this.tape.mode === "playing" && this.tape.getInputLevel()) {
      value |= 0x80;
    }

    return value;
  }

  ioWrite(port: number, value: number): boolean {
    if ((port & 0xff) !== 0xff) return false;

    const newCassetteOut = (value & 0x01) !== 0;
    const motorWasOn = this.motorOn;
    this.motorOn = (value & 0x04) !== 0;
    // The machine asks for tape: one stopped by hand goes on from where it is.
    if (this.motorOn && !motorWasOn) this.tape.play();
    this.wideMode = (value & 0x08) !== 0;

    // Record transitions when recording and motor is on
    if (this.tape.mode === "recording" && this.motorOn) {
      if (newCassetteOut !== this.prevCassetteOut) {
        this.tape.recordTransition(newCassetteOut);
      }
    }

    this.cassetteOut = newCassetteOut;
    this.prevCassetteOut = newCassetteOut;

    return true;
  }

  tick(tStates: number): void {
    if (!this.motorOn) return;
    this.tape.tick(tStates);
  }

  reset(): void {
    this.cassetteOut = false;
    this.prevCassetteOut = false;
    this.motorOn = false;
    this.wideMode = false;
    // The tapes are left as they are: a reset neither ejects nor rewinds one.
    // Their clocks were zeroed here and their place on the tape was not, so a
    // tape gave nothing until the clock had caught up with where it stood.
  }

  getState(): Record<string, unknown> {
    return {
      wideMode: this.wideMode,
      motorOn: this.motorOn,
      cassetteOut: this.cassetteOut,
      activeDeck: this.activeDeck,
      cassetteMode: this.tape.mode,
      cassettePosition: this.tape.tStateCounter,
      cassetteLength: this.tape.getTotalLength(),
    };
  }

  getFrameState(): Record<string, unknown> {
    return { wideMode: this.wideMode, activeDeck: this.activeDeck };
  }

  // --- Cassette API ---

  loadTape(data: Uint8Array, deck?: number): void {
    const t = this.tapes[deck ?? this.activeDeck];
    const transitions = casToTransitions(data, this.clockHz, this.baudRate);
    t.loadTransitions(transitions);
  }

  startRecording(deck?: number): void {
    this.tapes[deck ?? this.activeDeck].startRecording();
  }

  stopRecording(deck?: number): Uint8Array {
    const transitions = this.tapes[deck ?? this.activeDeck].stopRecording();
    return transitionsToCasFile(transitions, this.clockHz, this.baudRate);
  }

  /** Load pre-encoded transitions directly (for container formats like TZX, WAV) */
  loadTransitions(transitions: import("@/tools/ide/lib/core/emulator/cassette/cassette-tape").Transition[], deck?: number): void {
    this.tapes[deck ?? this.activeDeck].loadTransitions(transitions);
  }

  stop(deck?: number): void {
    this.tapes[deck ?? this.activeDeck].stop();
  }

  rewind(deck?: number): void {
    this.tapes[deck ?? this.activeDeck].rewind();
  }

  eject(deck?: number): void {
    this.tapes[deck ?? this.activeDeck].eject();
  }
}
