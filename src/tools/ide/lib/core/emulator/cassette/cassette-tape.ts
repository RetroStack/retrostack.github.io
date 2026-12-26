/**
 * Generic cassette tape transport.
 *
 * Manages FSK transitions, playback position, recording, and mode.
 * Shared by TRS-80 and Apple 1 cassette interfaces — each provides
 * its own encode/decode functions while reusing this transport layer.
 */

export interface Transition {
  tState: number;
  level: boolean;
}

export class CassetteTape {
  mode: "idle" | "playing" | "recording" = "idle";
  tStateCounter = 0;

  // Playback
  private transitions: Transition[] = [];
  private cursor = 0;
  private inputLevel = false;

  // Recording
  private recordedTransitions: Transition[] = [];

  /** Load pre-encoded transitions for playback */
  loadTransitions(transitions: Transition[]): void {
    this.transitions = transitions;
    this.cursor = 0;
    this.inputLevel = false;
    this.tStateCounter = 0;
    this.mode = "playing";
  }

  /** Start recording output transitions */
  startRecording(): void {
    this.recordedTransitions = [];
    this.tStateCounter = 0;
    this.mode = "recording";
  }

  /** Stop recording and return captured transitions */
  stopRecording(): Transition[] {
    const result = this.recordedTransitions;
    this.recordedTransitions = [];
    this.mode = "idle";
    return result;
  }

  /** Stop a playing tape where it is. It stays in the deck; a recording is ended with stopRecording. */
  stop(): void {
    if (this.mode === "playing") this.mode = "idle";
  }

  /** Play a stopped tape on from where it is. Nothing to play in an empty deck, or at a tape's end. */
  play(): void {
    if (this.mode === "idle" && this.cursor < this.transitions.length) this.mode = "playing";
  }

  /** Wind the tape back to its start and play it from there. Not while recording, and not an empty deck. */
  rewind(): void {
    if (this.mode === "recording" || this.transitions.length === 0) return;
    this.cursor = 0;
    this.inputLevel = false;
    this.tStateCounter = 0;
    this.mode = "playing";
  }

  /** Eject / clear all state */
  eject(): void {
    this.transitions = [];
    this.recordedTransitions = [];
    this.cursor = 0;
    this.inputLevel = false;
    this.tStateCounter = 0;
    this.mode = "idle";
  }

  /** Advance playback by tStates, updating the input level */
  tick(tStates: number): void {
    // A tape that is not moving keeps its place. The clock ran on while the
    // deck was idle, so a stopped tape would have skipped what it missed.
    if (this.mode === "idle") return;
    this.tStateCounter += tStates;

    if (this.mode !== "playing") return;

    // Advance cursor to the latest transition at or before tStateCounter
    while (
      this.cursor < this.transitions.length &&
      this.transitions[this.cursor].tState <= this.tStateCounter
    ) {
      this.inputLevel = this.transitions[this.cursor].level;
      this.cursor++;
    }

    // Auto-stop at end of tape
    if (this.cursor >= this.transitions.length && this.transitions.length > 0) {
      this.mode = "idle";
    }
  }

  /** Current tape input level (for CPU to read) */
  getInputLevel(): boolean {
    return this.inputLevel;
  }

  /** Record an output transition at the current tStateCounter */
  recordTransition(level: boolean): void {
    if (this.mode !== "recording") return;
    this.recordedTransitions.push({ tState: this.tStateCounter, level });
  }

  /** Total length of loaded tape in tStates */
  getTotalLength(): number {
    if (this.transitions.length === 0) return 0;
    return this.transitions[this.transitions.length - 1].tState;
  }
}
