/**
 * The machine's sound, on its way to the speakers.
 *
 * The emulator makes sound a frame at a time, and the browser plays it from a
 * clock of its own. Each block is queued to start where the one before it
 * ends, on the audio clock, so that blocks join without a gap or an overlap.
 * There was no such path: the Orchestra-85's samples were dropped.
 */
import { EmulatorAudioSink, MAX_QUEUED_SECONDS, START_LEAD_SECONDS, type SinkAudioContext } from "@/tools/ide/lib/emulator-audio";

const RATE = 44100;
/** A sixtieth of a second: what the emulator makes in a frame. */
const FRAME = 735;

interface Started {
  when: number;
  frames: number;
  rate: number;
  left: number[];
  right: number[];
  ended(): void;
}

/** As much of a browser's audio context as the sink uses, with its clock in the test's hands. */
function context(state: AudioContextState = "running") {
  const started: Started[] = [];
  const fake = {
    sampleRate: 48000,
    currentTime: 10,
    state,
    destination: {} as AudioNode,
    resumed: 0,
    resume() {
      fake.resumed++;
      return Promise.resolve();
    },
    createBuffer(channels: number, length: number, sampleRate: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { length, sampleRate, numberOfChannels: channels, getChannelData: (channel: number) => data[channel]! } as unknown as AudioBuffer;
    },
    createBufferSource() {
      const source = {
        buffer: null as AudioBuffer | null,
        onended: null as (() => void) | null,
        connect: jest.fn(),
        start(when: number) {
          const buffer = source.buffer!;
          started.push({
            when,
            frames: buffer.length,
            rate: buffer.sampleRate,
            left: [...buffer.getChannelData(0)],
            right: [...buffer.getChannelData(1)],
            ended: () => source.onended?.(),
          });
        },
      };
      return source as unknown as AudioBufferSourceNode;
    },
  };
  return { fake, started };
}

const block = (value: number, frames = FRAME) => new Float32Array(frames).fill(value);

function sinkWith(state: AudioContextState = "running") {
  const { fake, started } = context(state);
  const states: string[] = [];
  const sink = new EmulatorAudioSink(() => fake as unknown as SinkAudioContext, (now) => states.push(now));
  return { sink, fake, started, states };
}

describe("the machine's sound", () => {
  it("is queued block after block on the audio clock: each starts where the one before ends", () => {
    const { sink, started } = sinkWith();

    sink.push(block(0.1), block(-0.1), RATE);
    sink.push(block(0.2), block(-0.2), RATE);
    sink.push(block(0.3), block(-0.3), RATE);

    const first = 10 + START_LEAD_SECONDS;
    expect(started).toHaveLength(3);
    [first, first + FRAME / RATE, first + (2 * FRAME) / RATE].forEach((when, n) => expect(started[n]!.when).toBeCloseTo(when, 9));
    // Each block as it was made: its samples, both channels, at the rate it was made at.
    expect(started[1]).toMatchObject({ frames: FRAME, rate: RATE });
    expect(started[1]!.left[0]).toBeCloseTo(0.2);
    expect(started[1]!.right[FRAME - 1]).toBeCloseTo(-0.2);
  });

  it("starts afresh, a little ahead of now, once the queue has run dry", () => {
    const { sink, fake, started } = sinkWith();
    sink.push(block(0.1), block(0.1), RATE);
    started[0]!.ended();

    // The machine was paused for a while.
    fake.currentTime = 25;
    sink.push(block(0.1), block(0.1), RATE);

    expect(started[1]!.when).toBe(25 + START_LEAD_SECONDS);
  });

  it("drops what a machine running faster than the clock makes, past a quarter of a second ahead", () => {
    const { sink, started } = sinkWith();

    // Two seconds of frames with the clock standing still.
    for (let frame = 0; frame < 120; frame++) sink.push(block(0.1), block(0.1), RATE);

    // The queue ends a quarter of a second ahead of now, to within the block that crossed it.
    const ahead = started.at(-1)!.when + FRAME / RATE - 10;
    expect(ahead).toBeGreaterThan(MAX_QUEUED_SECONDS);
    expect(ahead).toBeLessThanOrEqual(MAX_QUEUED_SECONDS + FRAME / RATE + 1e-9);
    expect(started.length).toBeLessThan(20);
  });

  it("says it is playing while blocks are queued, and silent when the last has ended", () => {
    const { sink, started, states } = sinkWith();
    expect(sink.state).toBe("silent");

    sink.push(block(0.1), block(0.1), RATE);
    sink.push(block(0.1), block(0.1), RATE);
    expect(sink.state).toBe("playing");

    started[0]!.ended();
    expect(sink.state).toBe("playing");
    started[1]!.ended();
    expect(sink.state).toBe("silent");
    expect(states).toEqual(["playing", "silent"]);
  });

  it("waits for a click where the browser holds audio back, and plays once it is let go", () => {
    const { sink, fake, started, states } = sinkWith("suspended");

    sink.push(block(0.1), block(0.1), RATE);
    sink.push(block(0.1), block(0.1), RATE);

    // Nothing is queued against a clock that is not running; the browser is asked each time.
    expect(started).toEqual([]);
    expect(sink.state).toBe("needs-user-gesture");
    expect(fake.resumed).toBe(2);

    fake.state = "running";
    sink.push(block(0.1), block(0.1), RATE);

    expect(started).toHaveLength(1);
    expect(states).toEqual(["needs-user-gesture", "playing"]);
  });

  it("says so, once, where the browser has no audio, and breaks nothing", () => {
    const states: string[] = [];
    const sink = new EmulatorAudioSink(
      () => {
        throw new Error("AudioContext is not defined");
      },
      (now) => states.push(now),
    );

    sink.push(block(0.1), block(0.1), RATE);
    sink.push(block(0.1), block(0.1), RATE);

    expect(states).toEqual(["unavailable"]);
  });

  it("queues nothing for an empty block", () => {
    const { sink, started } = sinkWith();

    sink.push(new Float32Array(0), new Float32Array(0), RATE);

    expect(started).toEqual([]);
    expect(sink.state).toBe("silent");
  });
});
