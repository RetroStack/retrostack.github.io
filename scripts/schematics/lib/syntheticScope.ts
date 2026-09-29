/** Mulberry32: a small seeded generator, so examples come out byte-identical on every run. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How an output moves between levels: 10–90 % times, and optional ringing and pull-up tail. */
export interface EdgeShape {
  rise: number;
  fall: number;
  /** Damped ringing after each edge, as a fraction of the step. */
  ring?: { amount: number; hz: number; decay: number };
  /** A pull-up resistor finishing rising edges: the driver stops at `knee` volts, the resistor does the rest with time constant `tau`. */
  pullUp?: { knee: number; tau: number };
}

/** A logic signal: its level before the first change, then [time, level] changes in time order. */
export interface LogicSignal {
  initial: number;
  changes: [number, number][];
  shape: EdgeShape;
}

/** Smooth step from 0 to 1 centred on 0, taking `width` from 10 % to 90 %. */
const smoothStep = (t: number, width: number) => 0.5 * (1 + Math.tanh((2 * Math.atanh(0.8) * t) / width));

/** Volts of a logic signal at time `t`: every change is a smooth step, with its ringing and pull-up tail. */
export function logicVolts({ initial, changes, shape }: LogicSignal, t: number): number {
  let volts = initial;
  let from = initial;
  for (const [at, to] of changes) {
    const dt = t - at;
    const rising = to > from;
    const step = smoothStep(dt, rising ? shape.rise : shape.fall);
    if (rising && shape.pullUp) {
      const knee = Math.min(shape.pullUp.knee, to);
      volts += (knee - from) * step + (to - knee) * step * (1 - Math.exp(-Math.max(dt, 0) / shape.pullUp.tau));
    } else {
      volts += (to - from) * step;
    }
    if (shape.ring && dt > 0) volts += (to - from) * shape.ring.amount * Math.exp(-dt / shape.ring.decay) * Math.sin(2 * Math.PI * shape.ring.hz * dt) * step;
    from = to;
  }
  return volts;
}

/** Changes of a clock that rises at `firstRise + n·period` and stays high for `high`, covering `[from, to]`. */
export function clockChanges(firstRise: number, period: number, high: number, [low, hi]: [number, number], [from, to]: [number, number]): Pick<LogicSignal, "initial" | "changes"> {
  const changes: [number, number][] = [];
  for (let n = Math.floor((from - firstRise) / period) - 1; firstRise + n * period <= to + period; n++) {
    changes.push([firstRise + n * period, hi], [firstRise + n * period + high, low]);
  }
  return { initial: low, changes };
}

export interface ChannelSetup {
  volts: (t: number) => number;
  voltsPerDiv: number;
  /** Siglent's vertical offset: a trace sits (volts + offset) / voltsPerDiv divisions above the centre. */
  offset: number;
}

export interface ScopeSetup {
  secondsPerDiv: number;
  sampleRate: number;
  channels: ChannelSetup[];
  seed: number;
}

/** The SDS1000X-E digitises 25 codes per division, in signed 8 bits. */
const CODES_PER_DIV = 25;
/** Random noise before digitising, in codes (standard deviation). */
const NOISE_CODES = 0.4;

/**
 * A CSV export as an SDS1104X-E writes it with Para Save on (the header SigFyCSV
 * shows): 14 divisions of samples centred on the trigger, each value an 8-bit code
 * turned back into volts. More channels add columns, which no real export has
 * confirmed yet.
 */
export function siglentCsv({ secondsPerDiv, sampleRate, channels, seed }: ScopeSetup): string {
  const random = seededRandom(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const length = Math.round(14 * secondsPerDiv * sampleRate);
  const each = (format: (channel: ChannelSetup, n: number) => string) => channels.map((channel, i) => format(channel, i + 1)).join(",");
  const lines = [
    `Record Length,Analog:${length}`,
    `Sample Rate,${sampleRate.toFixed(1)}`,
    `Vertical Scale,${each((channel, n) => `CH${n}: ${channel.voltsPerDiv.toFixed(2)}`)}`,
    `Vertical Offset,${each((channel, n) => `CH${n}:${channel.offset.toFixed(5)}`)}`,
    `Horizontal Scale, ${secondsPerDiv.toFixed(9)}`,
    `Second,${each(() => "Volt")}`,
  ];
  for (let i = 0; i < length; i++) {
    const t = (i - length / 2) / sampleRate;
    const values = channels.map(({ volts, voltsPerDiv, offset }) => {
      const volt = voltsPerDiv / CODES_PER_DIV;
      const code = Math.max(-128, Math.min(127, Math.round((volts(t) + offset) / volt + NOISE_CODES * gauss())));
      const value = Math.round((code * volt - offset) * 1e5) / 1e5;
      return (value === 0 ? 0 : value).toFixed(5);
    });
    lines.push(`${t.toFixed(11)},${values.join(",")}`);
  }
  return `${lines.join("\n")}\n`;
}
