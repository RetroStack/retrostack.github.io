/**
 * The speaker: a cone moved by one line of a port.
 *
 * It was a component no machine declared, with nothing to drive it and
 * nothing to hear it: it kept the levels it was given without their timing.
 * It follows a line of an 8255's port C now, as the MPF-1's does, and hands
 * the worker the sound that line makes.
 */
import { Speaker } from "@/tools/ide/lib/core/emulator/components/generic/speaker";
import { PIA8255 } from "@/tools/ide/lib/core/emulator/components/chips/pia-8255";
import type { Bus } from "@/tools/ide/lib/types/emulator";

/** A clock that makes the arithmetic plain: a million ticks a second. */
const CLOCK_HZ = 1_000_000;
/** A sixtieth of a second of it. */
const FRAME = Math.round(CLOCK_HZ / 60);

function audio(speaker: Speaker) {
  const output = speaker.drainPeripheralOutput();
  if (output && output.kind !== "audio") throw new Error("a speaker makes sound and nothing else");
  return output;
}

/** Run a frame in which the line is toggled every `halfPeriod` ticks, and take its sound. */
function frameOfTone(speaker: Speaker, halfPeriod: number) {
  let ticks = 0;
  for (; ticks + halfPeriod <= FRAME; ticks += halfPeriod) {
    speaker.tick(halfPeriod);
    speaker.toggle();
  }
  // What is left of the frame after the last whole half of the wave.
  speaker.tick(FRAME - ticks);
  return audio(speaker);
}

function frameAtRest(speaker: Speaker) {
  speaker.tick(FRAME);
  return audio(speaker);
}

const hertz = (samples: number[]) => (samples.filter((sample, i) => i > 0 && samples[i - 1]! < 0 && sample >= 0).length * 44100) / samples.length;

describe("a speaker left alone", () => {
  it("makes no sound, and hands the worker nothing", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });

    expect(frameAtRest(speaker)).toBeNull();
    expect(frameAtRest(speaker)).toBeNull();
  });

  it("makes none of a level it is told again", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });

    speaker.tick(100);
    speaker.setState(false);

    expect(audio(speaker)).toBeNull();
    expect(speaker.getState()).toMatchObject({ state: false, toggleCount: 0 });
  });
});

describe("a speaker whose line a program toggles", () => {
  it("hands over the square wave that makes, at its pitch: every 500 ticks of a million is 1 kHz", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });

    const frames = [frameOfTone(speaker, 500), frameOfTone(speaker, 500), frameOfTone(speaker, 500), frameOfTone(speaker, 500)];

    expect(frames.every((frame) => frame!.sampleRate === 44100)).toBe(true);
    // The sound begins as the line first moves, 500 ticks into the first frame: that frame is the shorter by it.
    expect(frames[0]!.left.length).toBe(Math.floor(((FRAME - 500) * 44100) / CLOCK_HZ));
    // Each one after is a sixtieth of a second, give or take the sample a frame's end falls in.
    for (const frame of frames.slice(1)) expect(Math.abs(frame!.left.length - 735)).toBeLessThanOrEqual(1);
    const samples = frames.flatMap((frame) => [...frame!.left]);
    expect(Math.abs(hertz(samples) - 1000)).toBeLessThan(25);
    // It swings both ways about nothing, and never past full scale.
    expect(Math.max(...samples)).toBeGreaterThan(0.15);
    expect(Math.min(...samples)).toBeLessThan(-0.15);
    expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(1);
  });

  it("is one cone: the same on the left and on the right", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });

    const frame = frameOfTone(speaker, 500)!;

    expect([...frame.right]).toEqual([...frame.left]);
    // Two buffers, not one twice: each can be handed on by itself.
    expect(frame.right.buffer).not.toBe(frame.left.buffer);
  });

  it("is an octave up at half the wait", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });

    const samples = [frameOfTone(speaker, 250), frameOfTone(speaker, 250), frameOfTone(speaker, 250)].flatMap((frame) => [...frame!.left]);

    expect(Math.abs(hertz(samples) - 2000)).toBeLessThan(50);
  });

  it("counts each change of the line", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });

    speaker.toggle();
    speaker.toggle();
    speaker.setState(true);

    expect(speaker.getState()).toMatchObject({ state: true, toggleCount: 3 });
    expect(speaker.isOn()).toBe(true);
  });
});

describe("a speaker whose line comes to rest", () => {
  it("falls silent, wherever the line rests: a cone that is held makes no sound", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });
    frameOfTone(speaker, 500);
    // The tone ends with the line high, as the MPF-1's monitor leaves it.
    speaker.setState(true);

    const resting = Array.from({ length: 6 }, () => frameAtRest(speaker));

    // Still handed over while it settles, each frame quieter than the one before,
    const loudest = resting.map((frame) => Math.max(...[...frame!.left].map(Math.abs)));
    expect(loudest).toEqual([...loudest].sort((a, b) => b - a));
    // and settled to nothing by the time it stops: no jump when it does.
    expect(loudest.at(-1)).toBeLessThan(0.001);
  });

  it("then hands over nothing, until the line moves again", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });
    frameOfTone(speaker, 500);

    const after = Array.from({ length: 12 }, () => frameAtRest(speaker));

    expect(after.at(-1)).toBeNull();
    expect(after.slice(-3)).toEqual([null, null, null]);
    expect(frameOfTone(speaker, 500)).not.toBeNull();
  });

  it("is silent after a reset", () => {
    const speaker = new Speaker("speaker", { clockHz: CLOCK_HZ });
    frameOfTone(speaker, 500);

    speaker.reset();

    expect(frameAtRest(speaker)).toBeNull();
    expect(speaker.getState()).toMatchObject({ toggleCount: 0 });
  });
});

/*
 * The MPF-1's speaker is on bit 7 of its 8255's port C: the monitor's TONE
 * routine writes port 02H and toggles that bit with XOR 80H, as the
 * reconstructed listing of the monitor at electrickery.nl has it.
 */
describe("a speaker wired to a line of an 8255's port C", () => {
  function wired(bit = 7) {
    const chip = new PIA8255("pia-8255", { portBase: 0x00 });
    const speaker = new Speaker("speaker", { source: "pia-8255", bit, clockHz: CLOCK_HZ });
    speaker.attach({ getComponent: (id: string) => (id === "pia-8255" ? chip : undefined) } as unknown as Bus);
    return { chip, speaker };
  }
  /** Port A in, ports B and C out: what the MPF-1's monitor sets. */
  const MODE = 0x90;

  it("follows what is written to the port", () => {
    const { chip, speaker } = wired();
    chip.ioWrite(3, MODE);

    chip.ioWrite(2, 0xff);
    expect(speaker.isOn()).toBe(true);
    chip.ioWrite(2, 0x7f);
    expect(speaker.isOn()).toBe(false);
  });

  it("follows the line alone: the port's other bits, which scan the display, move nothing", () => {
    const { chip, speaker } = wired();
    chip.ioWrite(3, MODE);
    chip.ioWrite(2, 0xc1);
    const before = speaker.getState().toggleCount;

    for (const digits of [0xc2, 0xc4, 0xc8, 0xd0, 0xe0]) chip.ioWrite(2, digits);

    expect(speaker.getState().toggleCount).toBe(before);
  });

  it("follows a bit set and reset through the control port", () => {
    const { chip, speaker } = wired();
    chip.ioWrite(3, MODE);

    chip.ioWrite(3, 0x0f); // set bit 7
    expect(speaker.isOn()).toBe(true);
    chip.ioWrite(3, 0x0e); // reset bit 7
    expect(speaker.isOn()).toBe(false);
  });

  it("follows the mode being set, which clears the port", () => {
    const { chip, speaker } = wired();
    chip.ioWrite(3, MODE);
    chip.ioWrite(2, 0xff);

    chip.ioWrite(3, MODE);

    expect(speaker.isOn()).toBe(false);
  });

  it("sees a line that is an input as pulled high, whatever was written to it", () => {
    const { chip, speaker } = wired();
    // Port C's upper half an input: it drives nothing.
    chip.ioWrite(3, 0x98);

    chip.ioWrite(2, 0x00);

    expect(speaker.isOn()).toBe(true);
  });

  it("starts as the line stands, without that being a sound", () => {
    const { speaker } = wired();

    // An 8255 comes up with every port an input.
    expect(speaker.isOn()).toBe(true);
    expect(speaker.getState().toggleCount).toBe(0);
    expect(frameAtRest(speaker)).toBeNull();
  });

  it("can be wired to another line", () => {
    const { chip, speaker } = wired(6);
    chip.ioWrite(3, MODE);

    chip.ioWrite(2, 0x40);
    expect(speaker.isOn()).toBe(true);
    chip.ioWrite(2, 0x80);
    expect(speaker.isOn()).toBe(false);
  });

  it("is left alone where the chip it names is not in the machine", () => {
    const speaker = new Speaker("speaker", { source: "missing", clockHz: CLOCK_HZ });

    expect(() => speaker.attach({ getComponent: () => undefined } as unknown as Bus)).not.toThrow();
    expect(speaker.isOn()).toBe(false);
  });
});
