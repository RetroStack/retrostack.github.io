/**
 * Structural subsets of the Web Audio API.
 *
 * A real `AudioContext` satisfies these, and so does a recording fake. jsdom
 * has no Web Audio at all, so without them nothing in `driveAudio` could be
 * asserted - the same reasoning, and the same shape, as the chiptune engine's
 * `EngineAudioContext`.
 *
 * Only what the synth actually touches is declared. Every method added here
 * is one more thing a test fake has to implement.
 *
 * @module core/screensaver/lib/audioTypes
 */

export interface ParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): ParamLike;
  linearRampToValueAtTime(value: number, endTime: number): ParamLike;
  exponentialRampToValueAtTime(value: number, endTime: number): ParamLike;
  cancelScheduledValues(startTime: number): ParamLike;
}

export interface NodeLike {
  /**
   * Web Audio lets a node drive an `AudioParam` as well as another node, and
   * the spindle LFOs rely on it. Modelling both targets here is what keeps
   * that connection from needing a cast at the call site.
   */
  connect(destination: NodeLike | ParamLike): NodeLike;
  disconnect(): void;
}

export interface GainLike extends NodeLike {
  readonly gain: ParamLike;
}

export interface OscillatorLike extends NodeLike {
  type: string;
  readonly frequency: ParamLike;
  start(when?: number): void;
  stop(when?: number): void;
  onended: (() => void) | null;
}

export interface BufferSourceLike extends NodeLike {
  buffer: AudioBufferLike | null;
  loop: boolean;
  readonly playbackRate: ParamLike;
  start(when?: number, offset?: number, duration?: number): void;
  stop(when?: number): void;
  onended: (() => void) | null;
}

export interface BiquadLike extends NodeLike {
  type: string;
  readonly frequency: ParamLike;
  readonly Q: ParamLike;
}

export interface CompressorLike extends NodeLike {
  readonly threshold: ParamLike;
  readonly knee: ParamLike;
  readonly ratio: ParamLike;
  readonly attack: ParamLike;
  readonly release: ParamLike;
}

export interface AudioBufferLike {
  readonly length: number;
  readonly sampleRate: number;
  getChannelData(channel: number): Float32Array;
}

export interface AudioContextLike {
  /**
   * Whether the context is actually producing sound.
   *
   * Load-bearing: `resume()` is asynchronous, so this still reads
   * "suspended" immediately after one is issued. Anything deciding whether
   * audio is live has to watch this over time rather than read it once.
   */
  readonly state?: string;
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: NodeLike;
  createGain(): GainLike;
  createOscillator(): OscillatorLike;
  createBufferSource(): BufferSourceLike;
  createBiquadFilter(): BiquadLike;
  createDynamicsCompressor(): CompressorLike;
  createBuffer(channels: number, length: number, sampleRate: number): AudioBufferLike;
}
