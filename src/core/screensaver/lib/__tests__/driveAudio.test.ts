import { AUDIO_MASTER_GAIN, AUDIO_SEEK_MIN_INTERVAL_S } from "../constants";
import { createDriveAudio, MAX_EFFECTIVE_PEAK, MAX_ENVELOPE_PEAK } from "../driveAudio";
import { FakeAudioContext, FakeGain } from "./audioFakes";

function setup() {
  const context = new FakeAudioContext();
  const audio = createDriveAudio({ context, seed: 42 });
  return { context, audio };
}

describe("master chain", () => {
  it("routes through a compressor to the destination", () => {
    // The compressor is what stops seek transients poking out over the drone;
    // losing it would be an audible regression with no visible cause.
    const { context } = setup();
    const compressor = context.created.find((n) => n.kind === "compressor");
    expect(compressor).toBeDefined();
    expect(compressor?.connections).toContain(context.destination);
    const master = context.created.find((n) => n.kind === "gain");
    expect(master?.connections).toContain(compressor);
  });

  it("opens at the documented master gain", () => {
    const { context } = setup();
    const master = context.created.find((n): n is FakeGain => n instanceof FakeGain);
    expect(master?.gain.value).toBe(AUDIO_MASTER_GAIN);
  });
});

describe("spinUp / spinDown", () => {
  it("creates the four drone voices and both LFOs", () => {
    const { context, audio } = setup();
    audio.spinUp();
    // fundamental, harmonic, bearing saw, and two LFOs.
    expect(context.countCreated("oscillator")).toBe(5);
    // The looping airflow source.
    expect(context.countCreated("bufferSource")).toBe(1);
  });

  it("ramps the fundamental up to speed rather than fading a note in", () => {
    const { context, audio } = setup();
    audio.spinUp();
    const ramps = context.paramCalls.filter(
      (c) => c.param.name === "frequency" && c.method === "linearRampToValueAtTime",
    );
    // 90Hz fundamental and its 180Hz harmonic both arrive at full speed.
    expect(ramps.map((r) => r.value)).toEqual(expect.arrayContaining([90, 180]));
  });

  it("is idempotent - a second spinUp does not stack a second drone", () => {
    const { context, audio } = setup();
    audio.spinUp();
    const after = context.countCreated("oscillator");
    audio.spinUp();
    expect(context.countCreated("oscillator")).toBe(after);
  });

  it("winds the platter down and stops every running source", () => {
    const { context, audio } = setup();
    audio.spinUp();
    audio.spinDown();
    const running = context.sources.filter((s) => s.started !== null);
    expect(running.length).toBeGreaterThan(0);
    expect(running.every((s) => s.stopped !== null)).toBe(true);
  });

  it("ignores spinDown before spinUp", () => {
    const { audio } = setup();
    expect(() => audio.spinDown()).not.toThrow();
  });
});

describe("seek", () => {
  it("plays a single tick for a short seek", () => {
    const { context, audio } = setup();
    audio.seek(2, 1000);
    expect(context.countCreated("bufferSource")).toBe(1);
  });

  it("plays a click train for a long seek", () => {
    const { context, audio } = setup();
    audio.seek(900, 1000);
    expect(context.countCreated("bufferSource")).toBeGreaterThanOrEqual(10);
  });

  it("makes the train longer the further the head travels", () => {
    const counts = [0.2, 0.5, 0.9].map((fraction) => {
      const context = new FakeAudioContext();
      const audio = createDriveAudio({ context, seed: 7 });
      audio.seek(fraction * 1000, 1000);
      return context.countCreated("bufferSource");
    });
    expect(counts[1]).toBeGreaterThan(counts[0]);
    expect(counts[2]).toBeGreaterThan(counts[1]);
  });

  it("adds a body resonance so a train thunks rather than snaps", () => {
    const { context, audio } = setup();
    audio.seek(900, 1000);
    expect(context.countCreated("oscillator")).toBe(1);
  });

  it("drops seeks arriving on top of one another", () => {
    // Overlapping trains stop sounding like an actuator and start sounding
    // like static.
    const { context, audio } = setup();
    audio.seek(900, 1000);
    const afterFirst = context.countCreated("bufferSource");
    audio.seek(900, 1000);
    audio.seek(900, 1000);
    expect(context.countCreated("bufferSource")).toBe(afterFirst);
  });

  it("allows a new train once the interval has elapsed", () => {
    const { context, audio } = setup();
    audio.seek(900, 1000);
    const afterFirst = context.countCreated("bufferSource");
    context.currentTime += AUDIO_SEEK_MIN_INTERVAL_S * 2;
    audio.seek(900, 1000);
    expect(context.countCreated("bufferSource")).toBeGreaterThan(afterFirst);
  });

  it("ignores a zero-length disk", () => {
    const { context, audio } = setup();
    audio.seek(10, 0);
    expect(context.countCreated("bufferSource")).toBe(0);
  });
});

describe("levels", () => {
  it("never lets a voice reach the output above the documented ceiling", () => {
    // The automated guard on "subtle enough to seem real". Without it, one
    // nudged constant turns the screensaver into a novelty sound effect.
    // Measured at the output, so a loud voice behind a quiet bus still passes
    // and a quiet voice behind a hot bus still fails.
    const { context, audio } = setup();
    audio.spinUp();
    audio.seek(900, 1000);
    audio.read();
    audio.write();
    audio.park();
    const peaks = context.effectivePeaks();
    expect(peaks.length).toBeGreaterThan(0);
    expect(Math.max(...peaks)).toBeLessThanOrEqual(MAX_EFFECTIVE_PEAK);
  });

  it("keeps every transient voice within its own budget before the master", () => {
    const { context, audio } = setup();
    audio.seek(900, 1000);
    audio.read();
    audio.write();
    audio.park();
    expect(Math.max(...context.scheduledPeaks())).toBeLessThanOrEqual(MAX_ENVELOPE_PEAK);
  });

  it("keeps a read quieter than a write, and a write quieter than a park", () => {
    const peakOf = (play: (a: ReturnType<typeof createDriveAudio>) => void): number => {
      const context = new FakeAudioContext();
      play(createDriveAudio({ context, seed: 3 }));
      return Math.max(...context.scheduledPeaks());
    };
    const read = peakOf((a) => a.read());
    const write = peakOf((a) => a.write());
    const park = peakOf((a) => a.park());
    expect(read).toBeLessThan(write);
    expect(write).toBeLessThan(park);
  });
});

describe("node lifecycle", () => {
  it("disconnects every transient node when its source ends", () => {
    // Without this an overnight run retains hundreds of thousands of nodes.
    const { context, audio } = setup();
    audio.seek(900, 1000);
    audio.read();
    audio.write();
    audio.park();
    expect(context.disconnectCount).toBe(0);
    context.endAllSources();
    expect(context.disconnectCount).toBeGreaterThan(0);
  });

  it("stops long-lived sources and releases the chain on dispose", () => {
    const { context, audio } = setup();
    audio.spinUp();
    audio.dispose();
    expect(context.sources.every((s) => s.stopped !== null)).toBe(true);
    expect(context.disconnectCount).toBeGreaterThan(0);
  });

  it("schedules nothing after dispose", () => {
    const { context, audio } = setup();
    audio.dispose();
    const before = context.created.length;
    audio.spinUp();
    audio.seek(900, 1000);
    audio.read();
    audio.write();
    audio.park();
    expect(context.created.length).toBe(before);
  });

  it("tolerates a double dispose", () => {
    const { audio } = setup();
    audio.dispose();
    expect(() => audio.dispose()).not.toThrow();
  });
});

describe("setMuted", () => {
  it("ramps the master rather than stepping it", () => {
    // A step change on the master is an audible click.
    const { context, audio } = setup();
    audio.setMuted(true);
    const ramps = context.paramCalls.filter((c) => c.method === "linearRampToValueAtTime");
    expect(ramps.length).toBeGreaterThan(0);
    expect(ramps[ramps.length - 1].value).toBeLessThan(0.001);
  });

  it("restores the configured master gain when unmuted", () => {
    const { context, audio } = setup();
    audio.setMuted(true);
    audio.setMuted(false);
    const ramps = context.paramCalls.filter((c) => c.method === "linearRampToValueAtTime");
    expect(ramps[ramps.length - 1].value).toBe(AUDIO_MASTER_GAIN);
  });
});
