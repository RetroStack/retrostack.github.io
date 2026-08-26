/**
 * The slices of Web Audio and of `Worker` the playback engine actually uses.
 *
 * A real `AudioContext` and a real `Worker` satisfy these structurally, so
 * production passes the genuine objects. Tests pass small fakes — which matters
 * because jsdom provides neither, and mocking the full interfaces would be far
 * more code than the engine itself.
 */

export interface EngineAudioContext {
  readonly sampleRate: number;
  /** Advances in real time; the engine schedules everything against it. */
  readonly currentTime: number;
  readonly state: AudioContextState;
  readonly destination: AudioNode;
  resume(): Promise<void>;
  close(): Promise<void>;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBuffer;
  createBufferSource(): AudioBufferSourceNode;
  createGain(): GainNode;
  createAnalyser(): AnalyserNode;
}

export interface EngineWorker {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: MessageEvent) => void) | null;
  /** A worker that never loads reports here and nowhere else. */
  onerror: ((event: unknown) => void) | null;
  onmessageerror: ((event: unknown) => void) | null;
}

/** What the transport is doing, as the UI needs to show it. */
export type PlaybackState = "idle" | "loading" | "playing" | "stopped";

/**
 * What the `?debug=audio` HUD reports.
 *
 * These are the numbers that decide the levers in the architecture note: if
 * underruns appear, raise the chunk length, then drop a quality tier, then take
 * the AudioWorklet upgrade path.
 */
export interface PlaybackStats {
  /** Chunks scheduled but not yet finished playing. */
  queueDepth: number;
  /** Chunks requested from the worker but not yet returned. */
  pending: number;
  /** Times a chunk arrived too late to be scheduled ahead of the clock. */
  underruns: number;
  /** Render time of the most recent chunk, in milliseconds. */
  lastRenderMs: number;
  /**
   * Chunk audio duration divided by its render time.
   *
   * Above 1 is faster than realtime. This is the single number that says
   * whether the current quality tier fits the machine.
   */
  realtimeRatio: number;
}
