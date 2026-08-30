/**
 * A recording stand-in for Web Audio.
 *
 * jsdom has no `AudioContext`, and this project does not polyfill one, so
 * every assertion about the synth is made against what it *asked* the context
 * to do. The fake records node creation, the connection graph and every
 * scheduled `AudioParam` call, and lets a test drive the clock by hand.
 */

import type {
  AudioBufferLike,
  AudioContextLike,
  BiquadLike,
  BufferSourceLike,
  CompressorLike,
  GainLike,
  NodeLike,
  OscillatorLike,
  ParamLike,
} from "../audioTypes";

export interface ParamCall {
  readonly param: FakeParam;
  readonly method: "setValueAtTime" | "linearRampToValueAtTime" | "exponentialRampToValueAtTime" | "cancelScheduledValues";
  readonly value: number;
  readonly time: number;
}

export class FakeParam implements ParamLike {
  value = 0;
  constructor(
    readonly owner: FakeNode,
    readonly name: string,
    private readonly log: ParamCall[],
  ) {}

  setValueAtTime(value: number, startTime: number): ParamLike {
    this.value = value;
    this.log.push({ param: this, method: "setValueAtTime", value, time: startTime });
    return this;
  }
  linearRampToValueAtTime(value: number, endTime: number): ParamLike {
    this.value = value;
    this.log.push({ param: this, method: "linearRampToValueAtTime", value, time: endTime });
    return this;
  }
  exponentialRampToValueAtTime(value: number, endTime: number): ParamLike {
    this.value = value;
    this.log.push({ param: this, method: "exponentialRampToValueAtTime", value, time: endTime });
    return this;
  }
  cancelScheduledValues(startTime: number): ParamLike {
    this.log.push({ param: this, method: "cancelScheduledValues", value: 0, time: startTime });
    return this;
  }
}

export class FakeNode implements NodeLike {
  connections: Array<NodeLike | ParamLike> = [];
  disconnectCount = 0;
  constructor(
    readonly kind: string,
    readonly ctx: FakeAudioContext,
  ) {}

  connect(destination: NodeLike | ParamLike): NodeLike {
    this.connections.push(destination);
    this.ctx.connectCount++;
    return this as unknown as NodeLike;
  }
  disconnect(): void {
    this.disconnectCount++;
    this.ctx.disconnectCount++;
  }
}

export class FakeGain extends FakeNode implements GainLike {
  readonly gain: FakeParam;
  constructor(ctx: FakeAudioContext) {
    super("gain", ctx);
    this.gain = new FakeParam(this, "gain", ctx.paramCalls);
  }
}

export class FakeOscillator extends FakeNode implements OscillatorLike {
  type = "sine";
  readonly frequency: FakeParam;
  onended: (() => void) | null = null;
  started: number | null = null;
  stopped: number | null = null;
  constructor(ctx: FakeAudioContext) {
    super("oscillator", ctx);
    this.frequency = new FakeParam(this, "frequency", ctx.paramCalls);
    ctx.sources.push(this);
  }
  start(when = 0): void {
    this.started = when;
  }
  stop(when = 0): void {
    this.stopped = when;
  }
}

export class FakeBufferSource extends FakeNode implements BufferSourceLike {
  buffer: AudioBufferLike | null = null;
  loop = false;
  readonly playbackRate: FakeParam;
  onended: (() => void) | null = null;
  started: number | null = null;
  stopped: number | null = null;
  constructor(ctx: FakeAudioContext) {
    super("bufferSource", ctx);
    this.playbackRate = new FakeParam(this, "playbackRate", ctx.paramCalls);
    ctx.sources.push(this);
  }
  start(when = 0): void {
    this.started = when;
  }
  stop(when = 0): void {
    this.stopped = when;
  }
}

export class FakeBiquad extends FakeNode implements BiquadLike {
  type = "lowpass";
  readonly frequency: FakeParam;
  readonly Q: FakeParam;
  constructor(ctx: FakeAudioContext) {
    super("biquad", ctx);
    this.frequency = new FakeParam(this, "frequency", ctx.paramCalls);
    this.Q = new FakeParam(this, "Q", ctx.paramCalls);
  }
}

export class FakeCompressor extends FakeNode implements CompressorLike {
  readonly threshold: FakeParam;
  readonly knee: FakeParam;
  readonly ratio: FakeParam;
  readonly attack: FakeParam;
  readonly release: FakeParam;
  constructor(ctx: FakeAudioContext) {
    super("compressor", ctx);
    this.threshold = new FakeParam(this, "threshold", ctx.paramCalls);
    this.knee = new FakeParam(this, "knee", ctx.paramCalls);
    this.ratio = new FakeParam(this, "ratio", ctx.paramCalls);
    this.attack = new FakeParam(this, "attack", ctx.paramCalls);
    this.release = new FakeParam(this, "release", ctx.paramCalls);
  }
}

export class FakeAudioContext implements AudioContextLike {
  currentTime = 0;
  readonly sampleRate = 48_000;
  readonly destination: FakeNode;
  readonly paramCalls: ParamCall[] = [];
  readonly sources: Array<FakeOscillator | FakeBufferSource> = [];
  readonly created: FakeNode[] = [];
  connectCount = 0;
  disconnectCount = 0;
  state = "running";

  constructor() {
    this.destination = new FakeNode("destination", this);
  }

  private track<T extends FakeNode>(node: T): T {
    this.created.push(node);
    return node;
  }

  createGain(): GainLike {
    return this.track(new FakeGain(this));
  }
  createOscillator(): OscillatorLike {
    return this.track(new FakeOscillator(this));
  }
  createBufferSource(): BufferSourceLike {
    return this.track(new FakeBufferSource(this));
  }
  createBiquadFilter(): BiquadLike {
    return this.track(new FakeBiquad(this));
  }
  createDynamicsCompressor(): CompressorLike {
    return this.track(new FakeCompressor(this));
  }
  createBuffer(channels: number, length: number, sampleRate: number): AudioBufferLike {
    const data = new Float32Array(length);
    return { length, sampleRate, getChannelData: () => data };
  }

  /** Fire every pending `onended`, as the browser would when sources finish. */
  endAllSources(): void {
    for (const source of this.sources) {
      const handler = source.onended;
      source.onended = null;
      handler?.();
    }
  }

  /** Peaks of every scheduled gain attack, as written at the node itself. */
  scheduledPeaks(): number[] {
    return this.paramCalls
      .filter((call) => call.param.name === "gain" && call.method === "linearRampToValueAtTime")
      .map((call) => call.value);
  }

  /**
   * Peaks as they actually reach the destination.
   *
   * A raw peak is not what anyone hears: a voice at 0.05 feeding a submix bus
   * at 1.0 and then a master at 0.18 arrives far quieter, and the spindle bus
   * itself ramps to 1.0 while carrying nothing but voices already budgeted
   * well below that. Multiplying each envelope by the gains downstream of it
   * is the only way to ask "is this subtle" and get a meaningful answer.
   */
  effectivePeaks(): number[] {
    return this.paramCalls
      .filter(
        (call) =>
          call.param.name === "gain" &&
          call.method === "linearRampToValueAtTime" &&
          this.isVoice(call.param.owner),
      )
      .map((call) => call.value * this.downstreamGain(call.param.owner));
  }

  /**
   * Whether a gain node is a voice rather than a submix bus.
   *
   * A bus has other gain nodes feeding it - the spindle bed collects four
   * voices, the master collects the bed and every transient. Its own level is
   * never what anyone hears, because the voices behind it have already been
   * budgeted and are multiplied by it in `downstreamGain`. A voice is fed only
   * by oscillators, sources and filters.
   */
  private isVoice(node: FakeNode): boolean {
    if (!(node instanceof FakeGain)) return false;
    return !this.created.some(
      (other) => other instanceof FakeGain && other !== node && other.connections.includes(node),
    );
  }

  /** Product of every gain between `from` and the destination, exclusive. */
  private downstreamGain(from: FakeNode): number {
    let product = 1;
    let current: FakeNode | undefined = from;
    const seen = new Set<FakeNode>();

    while (current && !seen.has(current)) {
      seen.add(current);
      const next: FakeNode | undefined = current.connections.find(
        (target): target is FakeNode => target instanceof FakeNode,
      );
      if (!next || next === this.destination) break;
      if (next instanceof FakeGain) product *= next.gain.value;
      current = next;
    }
    return product;
  }

  countCreated(kind: string): number {
    return this.created.filter((node) => node.kind === kind).length;
  }
}
