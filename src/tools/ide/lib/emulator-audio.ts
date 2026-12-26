/**
 * The machine's sound, on its way to the speakers.
 *
 * The emulator makes sound in its worker a frame at a time. Each block is
 * queued here as an `AudioBuffer` on the browser's audio clock, to start
 * exactly where the block before it ends, so blocks join without a gap or an
 * overlap; the browser's audio thread keeps the time, not a JavaScript timer.
 * What the queue holds is counted from each block's `onended`, as Chiptune
 * Studio's playback counts its chunks (a tool cannot import another's code,
 * and that engine asks its worker for chunks where this one is handed them).
 *
 * A machine can run faster than the clock, with the throttle off, or slower.
 * Faster, what is more than a quarter of a second ahead is dropped; slower,
 * the queue runs dry and starts afresh a little ahead of now.
 *
 * @module tools/ide/lib/emulator-audio
 */

import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

/** As much of a browser's `AudioContext` as the sink uses. A real one fits; a test passes a small one. */
export interface SinkAudioContext {
  readonly currentTime: number;
  readonly state: AudioContextState;
  readonly destination: AudioNode;
  resume(): Promise<void>;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBuffer;
  createBufferSource(): AudioBufferSourceNode;
}

/**
 * What has become of the machine's sound: nothing is playing; it is playing;
 * the browser holds it back until the page has been clicked; or this browser
 * has no audio to play it with.
 */
export type EmulatorAudioState = "silent" | "playing" | "needs-user-gesture" | "unavailable";

/** How far ahead of now the first block of a run starts: at now exactly it would already be late. */
export const START_LEAD_SECONDS = 0.06;

/** How much sound may wait in the queue. More than this is a machine running ahead of the clock. */
export const MAX_QUEUED_SECONDS = 0.25;

export class EmulatorAudioSink {
  private context: SinkAudioContext | null = null;
  /** Where the next block starts on the audio clock. */
  private nextStartTime = 0;
  /** Blocks queued that have not finished playing. */
  private queued = 0;
  private current: EmulatorAudioState = "silent";

  constructor(
    private readonly createContext: () => SinkAudioContext,
    private readonly onState: (state: EmulatorAudioState) => void = () => undefined,
  ) {}

  get state(): EmulatorAudioState {
    return this.current;
  }

  /** Queue a block of stereo samples, in -1 to 1 at `sampleRate`, to play straight after the last. */
  push(left: Float32Array, right: Float32Array, sampleRate: number): void {
    if (left.length === 0 || this.current === "unavailable") return;
    const context = this.contextOrNone();
    if (!context) return;

    if (context.state !== "running") {
      // A browser holds audio back until the page has been clicked. Its clock
      // stands still meanwhile, so nothing is queued against it; it is asked
      // again with each block, and lets go once there has been a click.
      void context.resume().catch(() => undefined);
      this.say("needs-user-gesture");
      return;
    }

    const now = context.currentTime;
    if (this.queued === 0 || this.nextStartTime < now) this.nextStartTime = now + START_LEAD_SECONDS;
    if (this.nextStartTime - now > MAX_QUEUED_SECONDS) return;

    const buffer = context.createBuffer(2, left.length, sampleRate);
    buffer.getChannelData(0).set(left);
    buffer.getChannelData(1).set(right);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => {
      this.queued--;
      if (this.queued === 0 && this.current === "playing") this.say("silent");
    };
    source.start(this.nextStartTime);
    this.nextStartTime += left.length / sampleRate;
    this.queued++;
    this.say("playing");
  }

  /** The audio context, made when sound first arrives. None where the browser has no audio: said once. */
  private contextOrNone(): SinkAudioContext | null {
    if (this.context) return this.context;
    try {
      this.context = this.createContext();
    } catch {
      this.say("unavailable");
    }
    return this.context;
  }

  private say(state: EmulatorAudioState): void {
    if (state === this.current) return;
    this.current = state;
    this.onState(state);
  }
}

/** A sink that tells the page what has become of the sound, for the status bar and the agent's tools to say. */
export function createEmulatorAudio(createContext: () => SinkAudioContext): EmulatorAudioSink {
  return new EmulatorAudioSink(createContext, (state) => useEmulatorStore.getState().setAudioState(state));
}

let sink: EmulatorAudioSink | null = null;

/** The page's audio, made on first use. Its context is created when sound first arrives, not before. */
export function emulatorAudio(): EmulatorAudioSink {
  sink ??= createEmulatorAudio(() => new AudioContext());
  return sink;
}

/** Stand another sink in for the page's, as a test does. Returns the way back. */
export function replaceEmulatorAudio(replacement: EmulatorAudioSink): () => void {
  const before = sink;
  sink = replacement;
  return () => {
    sink = before;
  };
}
