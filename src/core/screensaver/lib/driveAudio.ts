/**
 * Procedural hard drive noise.
 *
 * The brief was sound "subtle enough to seem real", which rules out samples:
 * a looped recording of a drive is recognisable as a loop within about
 * fifteen seconds, and the seek chatter has to track what the head is
 * actually doing. So everything here is synthesised - a spindle bed that runs
 * continuously, and transients scheduled per simulation event.
 *
 * Three details do most of the work of making it read as a drive in a case
 * rather than as a synth patch:
 *
 *   - the compressor, which stops seek transients poking out over the drone;
 *   - the two slow LFOs, without which the bed is obviously a held chord;
 *   - the body resonance on the first click of a seek train, which is the
 *     actuator thunking against the chassis.
 *
 * React-free and DOM-free. It takes an `AudioContextLike`, so a recording
 * fake stands in under Jest - jsdom has no Web Audio.
 *
 * @module core/screensaver/lib/driveAudio
 */

import {
  AUDIO_MASTER_GAIN,
  AUDIO_NOISE_BUFFER_S,
  AUDIO_SEEK_MIN_INTERVAL_S,
} from "@/core/screensaver/lib/constants";
import { createRng, nextFloat } from "@/core/screensaver/lib/rng";
import type {
  AudioBufferLike,
  AudioContextLike,
  GainLike,
  NodeLike,
  OscillatorLike,
  BufferSourceLike,
} from "@/core/screensaver/lib/audioTypes";
import type { RngState } from "@/core/screensaver/lib/rng";

// =============================================================================
// Level budget
//
// Every value here is a linear gain applied before the master. They are
// asserted against in the test suite so that "subtle" cannot regress
// unnoticed - the failure mode this guards is someone nudging one voice up to
// hear it better and turning the screensaver into a novelty sound effect.
// =============================================================================

/** Spindle: fundamental, second harmonic, bearing whine, airflow. */
const GAIN_SPINDLE_FUNDAMENTAL = 0.02;
const GAIN_SPINDLE_HARMONIC = 0.01;
const GAIN_SPINDLE_BEARING = 0.008;
const GAIN_SPINDLE_AIR = 0.012;

/** Transients. */
const GAIN_SEEK_TICK = 0.05;
const GAIN_SEEK_CLICK = 0.035;
const GAIN_SEEK_BODY = 0.012;
const GAIN_READ = 0.006;
const GAIN_WRITE = 0.022;
const GAIN_PARK = 0.06;
const GAIN_PARK_BODY = 0.03;

/** The highest any single voice envelope may peak at, before the master. */
export const MAX_ENVELOPE_PEAK = GAIN_PARK;

/**
 * The highest level any one voice may reach at the output.
 *
 * Roughly -39 dBFS. This is the number that actually encodes "subtle enough
 * to seem real", because it accounts for the master and any submix bus in
 * between rather than looking at a voice in isolation.
 */
export const MAX_EFFECTIVE_PEAK = GAIN_PARK * AUDIO_MASTER_GAIN;

// =============================================================================
// Physical constants
// =============================================================================

/** 5400 RPM is 90 revolutions a second. */
const SPINDLE_HZ = 90;
const SPIN_UP_S = 1.2;
const SPIN_DOWN_S = 2.5;
/** Below this fraction of the disk a seek is one tick, not a train. */
const SHORT_SEEK_THRESHOLD = 0.06;
/** Floor for exponential ramps: the API rejects a target of zero. */
const SILENCE = 0.0001;

export interface DriveAudioOptions {
  readonly context: AudioContextLike;
  /** Where to route. Defaults to the context destination. */
  readonly destination?: NodeLike;
  readonly masterGain?: number;
  readonly seed?: number;
}

export interface DriveAudio {
  /** Bring the platter up to speed and start the bed. */
  spinUp(): void;
  /** Wind the platter down and stop the bed. */
  spinDown(): void;
  /** Head movement. `distance` and `total` are in clusters. */
  seek(distance: number, total: number): void;
  read(): void;
  write(): void;
  /** The end-of-run thunk. */
  park(): void;
  /** Ramp the master to silence and back, without a click. */
  setMuted(muted: boolean): void;
  /** Stop everything and release every node. */
  dispose(): void;
}

/** One shared noise buffer; every transient reads a random slice of it. */
function createNoiseBuffer(context: AudioContextLike, rng: RngState): AudioBufferLike {
  const length = Math.max(1, Math.floor(context.sampleRate * AUDIO_NOISE_BUFFER_S));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = nextFloat(rng) * 2 - 1;
  return buffer;
}

export function createDriveAudio(options: DriveAudioOptions): DriveAudio {
  const { context } = options;
  const rng = createRng(options.seed ?? 0x5eed);
  const output = options.destination ?? context.destination;

  // ---------------------------------------------------------------------------
  // Master chain
  // ---------------------------------------------------------------------------

  const master = context.createGain();
  master.gain.value = options.masterGain ?? AUDIO_MASTER_GAIN;

  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -24;
  compressor.knee.value = 12;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.2;

  master.connect(compressor);
  compressor.connect(output);

  const noise = createNoiseBuffer(context, rng);

  /** Long-lived nodes, torn down by `dispose`. */
  const persistent: NodeLike[] = [master, compressor];
  const running: Array<OscillatorLike | BufferSourceLike> = [];

  let spindleGain: GainLike | null = null;
  let fundamental: OscillatorLike | null = null;
  let harmonic: OscillatorLike | null = null;
  let lastSeekAt = -Infinity;
  let disposed = false;

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Schedule an attack/decay envelope.
   *
   * Exponential decay rather than linear: a linear tail on a click sounds like
   * a fade, an exponential one sounds like something stopping.
   */
  function envelope(gain: GainLike, at: number, peak: number, attack: number, decay: number): void {
    gain.gain.setValueAtTime(SILENCE, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(SILENCE, at + attack + decay);
  }

  /**
   * Play one filtered noise burst.
   *
   * The nodes disconnect themselves when the source ends. Without that, a run
   * left going overnight retains hundreds of thousands of graph nodes - which
   * is the single most likely way for this file to become a memory leak.
   */
  function burst(
    at: number,
    duration: number,
    peak: number,
    attack: number,
    decay: number,
    filterType: string,
    frequency: number,
    q: number,
    highpassAt?: number,
  ): void {
    if (disposed) return;

    const source = context.createBufferSource();
    source.buffer = noise;
    const offset = nextFloat(rng) * Math.max(0, AUDIO_NOISE_BUFFER_S - duration);

    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;

    const gain = context.createGain();
    envelope(gain, at, peak, attack, decay);

    const chain: NodeLike[] = [source, filter];
    source.connect(filter);

    if (highpassAt !== undefined) {
      const highpass = context.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = highpassAt;
      filter.connect(highpass);
      highpass.connect(gain);
      chain.push(highpass);
    } else {
      filter.connect(gain);
    }

    gain.connect(master);
    chain.push(gain);

    source.onended = () => {
      for (const node of chain) node.disconnect();
    };
    source.start(at, offset, duration);
    source.stop(at + duration);
  }

  /** A damped sine - the chassis ringing after a mechanical thump. */
  function resonance(at: number, frequency: number, peak: number, decay: number): void {
    if (disposed) return;

    const osc = context.createOscillator();
    osc.type = "sine";
    osc.frequency.value = frequency;

    const gain = context.createGain();
    envelope(gain, at, peak, 0.001, decay);

    osc.connect(gain);
    gain.connect(master);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + decay + 0.01);
  }

  // ---------------------------------------------------------------------------
  // Public surface
  // ---------------------------------------------------------------------------

  function spinUp(): void {
    if (disposed || spindleGain) return;
    const now = context.currentTime;

    const bed = context.createGain();
    bed.gain.setValueAtTime(SILENCE, now);
    bed.gain.linearRampToValueAtTime(1, now + SPIN_UP_S);
    bed.connect(master);
    persistent.push(bed);
    spindleGain = bed;

    // Rotation fundamental and its second harmonic. Ramping the frequency up
    // alongside the gain is what makes it sound like a platter reaching speed
    // rather than a note fading in.
    const makeTone = (frequency: number, gainValue: number): OscillatorLike => {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency * 0.4, now);
      osc.frequency.linearRampToValueAtTime(frequency, now + SPIN_UP_S);
      const gain = context.createGain();
      gain.gain.value = gainValue;
      osc.connect(gain);
      gain.connect(bed);
      persistent.push(gain);
      osc.start(now);
      running.push(osc);
      return osc;
    };

    fundamental = makeTone(SPINDLE_HZ, GAIN_SPINDLE_FUNDAMENTAL);
    harmonic = makeTone(SPINDLE_HZ * 2, GAIN_SPINDLE_HARMONIC);

    // Bearing whine: a sawtooth squeezed through a narrow band high up.
    const bearing = context.createOscillator();
    bearing.type = "sawtooth";
    bearing.frequency.value = SPINDLE_HZ;
    const bearingFilter = context.createBiquadFilter();
    bearingFilter.type = "bandpass";
    bearingFilter.frequency.value = 2700;
    bearingFilter.Q.value = 18;
    const bearingGain = context.createGain();
    bearingGain.gain.value = GAIN_SPINDLE_BEARING;
    bearing.connect(bearingFilter);
    bearingFilter.connect(bearingGain);
    bearingGain.connect(bed);
    persistent.push(bearingFilter, bearingGain);
    bearing.start(now);
    running.push(bearing);

    // Airflow: looped noise, banded to the range a case fan and platter wash
    // actually occupy.
    const air = context.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    const airLow = context.createBiquadFilter();
    airLow.type = "lowpass";
    airLow.frequency.value = 900;
    airLow.Q.value = 0.7;
    const airHigh = context.createBiquadFilter();
    airHigh.type = "highpass";
    airHigh.frequency.value = 120;
    const airGain = context.createGain();
    airGain.gain.value = GAIN_SPINDLE_AIR;
    air.connect(airLow);
    airLow.connect(airHigh);
    airHigh.connect(airGain);
    airGain.connect(bed);
    persistent.push(airLow, airHigh, airGain);
    air.start(now);
    running.push(air);

    // Two slow LFOs. Without them the bed is a held chord and the ear files it
    // as music within seconds.
    const drift = context.createOscillator();
    drift.type = "sine";
    drift.frequency.value = 0.13;
    const driftDepth = context.createGain();
    driftDepth.gain.value = 1.8;
    drift.connect(driftDepth);
    driftDepth.connect(bearingFilter.frequency);
    persistent.push(driftDepth);
    drift.start(now);
    running.push(drift);

    const breathe = context.createOscillator();
    breathe.type = "sine";
    breathe.frequency.value = 0.07;
    const breatheDepth = context.createGain();
    breatheDepth.gain.value = 0.0015;
    breathe.connect(breatheDepth);
    breatheDepth.connect(bearingGain.gain);
    persistent.push(breatheDepth);
    breathe.start(now);
    running.push(breathe);
  }

  function spinDown(): void {
    if (disposed || !spindleGain) return;
    const now = context.currentTime;
    const end = now + SPIN_DOWN_S;

    spindleGain.gain.cancelScheduledValues(now);
    spindleGain.gain.setValueAtTime(spindleGain.gain.value, now);
    spindleGain.gain.exponentialRampToValueAtTime(SILENCE, end);

    for (const tone of [fundamental, harmonic]) {
      if (!tone) continue;
      tone.frequency.cancelScheduledValues(now);
      tone.frequency.exponentialRampToValueAtTime(SPINDLE_HZ * 0.3, end);
    }

    for (const source of running) source.stop(end);
    running.length = 0;
    spindleGain = null;
    fundamental = null;
    harmonic = null;
  }

  function seek(distance: number, total: number): void {
    if (disposed || total <= 0) return;

    const now = context.currentTime;
    // One train in flight. Overlapping trains stop sounding like an actuator
    // and start sounding like static.
    if (now - lastSeekAt < AUDIO_SEEK_MIN_INTERVAL_S) return;
    lastSeekAt = now;

    const d = Math.max(0, Math.min(1, distance / total));

    if (d < SHORT_SEEK_THRESHOLD) {
      burst(now, 0.006, GAIN_SEEK_TICK, 0.0008, 0.012, "bandpass", 3200, 6);
      return;
    }

    // A long seek is a fast dense chatter; a short one a sparse tick-tick.
    const clicks = 2 + Math.round(d * 10);
    const spacing = 0.006 + 0.01 * (1 - d);

    for (let i = 0; i < clicks; i++) {
      const jitter = 1 + (nextFloat(rng) - 0.5) * 0.5;
      const at = now + i * spacing * jitter;
      const frequency = (1800 + 2600 * d) * (1 + (nextFloat(rng) - 0.5) * 0.3);
      const q = 4 + 6 * d;
      // The train decays across its length, as the actuator settles.
      const peak = GAIN_SEEK_CLICK * (0.55 + 0.45 * d) * (0.75 + 0.25 * (1 - i / clicks));
      burst(at, 0.02, peak, 0.0005, 0.008 + 0.014 * (1 - d), "bandpass", frequency, q, 500);
    }

    resonance(now, 240, GAIN_SEEK_BODY, 0.025);
  }

  function read(): void {
    // Real reads are very nearly silent, and pretending otherwise is the
    // difference between a drive and a Geiger counter.
    if (!disposed) burst(context.currentTime, 0.03, GAIN_READ, 0.004, 0.026, "bandpass", 5200, 2);
  }

  function write(): void {
    if (disposed) return;
    const now = context.currentTime;
    burst(now, 0.02, GAIN_WRITE, 0.0006, 0.01, "bandpass", 1400, 5);
    burst(now + 0.009, 0.02, GAIN_WRITE * 0.8, 0.0006, 0.01, "bandpass", 1400, 5);
  }

  function park(): void {
    if (disposed) return;
    const now = context.currentTime;
    burst(now, 0.012, GAIN_PARK, 0.001, 0.05, "bandpass", 700, 3);
    resonance(now, 160, GAIN_PARK_BODY, 0.06);
  }

  function setMuted(muted: boolean): void {
    if (disposed) return;
    const now = context.currentTime;
    const target = muted ? SILENCE : (options.masterGain ?? AUDIO_MASTER_GAIN);
    // Ramped, not set: a step change on the master is an audible click.
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(target, now + 0.12);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const source of running) {
      try {
        source.stop();
      } catch {
        // Already stopped, which is not a problem worth reporting.
      }
    }
    running.length = 0;
    for (const node of persistent) node.disconnect();
    persistent.length = 0;
    spindleGain = null;
    fundamental = null;
    harmonic = null;
  }

  return { spinUp, spinDown, seek, read, write, park, setMuted, dispose };
}
