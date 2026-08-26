/**
 * Stand-ins for the two things jsdom does not provide.
 *
 * The fake worker runs the *real* `RenderSession`, so the tests exercise the
 * genuine render path — only the thread boundary is simulated. The fake context
 * makes the audio clock something a test can move by hand, the only way to
 * assert on scheduling without waiting in real time.
 */

import type { EngineAudioContext, EngineWorker } from "@/tools/chiptune/lib/playback/types";
import type { WorkerCommand, WorkerEvent } from "@/tools/chiptune/worker/protocol";
import { RenderSession } from "@/tools/chiptune/worker/renderSession";

export class FakeSource {
  buffer: AudioBuffer | null = null;
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stopped = false;
  ended = false;

  constructor(private readonly context: FakeAudioContext) {}

  connect(): void {}

  start(when: number): void {
    this.startedAt = when;
    this.context.sources.push(this);
  }

  stop(): void {
    this.stopped = true;
  }

  get duration(): number {
    const buffer = this.buffer as unknown as { length: number } | null;
    return buffer ? buffer.length / this.context.sampleRate : 0;
  }
}

export class FakeAudioContext implements EngineAudioContext {
  sampleRate = 8000;
  currentTime = 0;
  state: AudioContextState = "suspended";
  destination = {} as AudioNode;
  readonly sources: FakeSource[] = [];
  gainValue = 1;

  async resume(): Promise<void> {
    this.state = "running";
  }

  async close(): Promise<void> {
    this.state = "closed";
  }

  createBuffer(numberOfChannels: number, length: number): AudioBuffer {
    const channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    return {
      length,
      numberOfChannels,
      sampleRate: this.sampleRate,
      duration: length / this.sampleRate,
      getChannelData: (index: number) => channels[index],
      copyToChannel: (source: Float32Array, index: number) => channels[index].set(source),
    } as unknown as AudioBuffer;
  }

  createBufferSource(): AudioBufferSourceNode {
    return new FakeSource(this) as unknown as AudioBufferSourceNode;
  }

  createGain(): GainNode {
    // Arrow accessors so the fake reads and writes the context's own field
    // without aliasing `this`.
    const gain = {};
    Object.defineProperty(gain, "value", {
      get: () => this.gainValue,
      set: (next: number) => {
        this.gainValue = next;
      },
    });
    return { gain, connect: () => {} } as unknown as GainNode;
  }

  createAnalyser(): AnalyserNode {
    return { connect: () => {}, fftSize: 2048 } as unknown as AnalyserNode;
  }

  /** Move the clock, firing `onended` for every source that has finished by then. */
  advanceTo(time: number): void {
    this.currentTime = time;
    for (const source of [...this.sources]) {
      if (source.ended || source.startedAt === null) continue;
      if (source.stopped || source.startedAt + source.duration <= time) {
        source.ended = true;
        source.onended?.();
      }
    }
  }

  /** Sources still scheduled or sounding. */
  liveSources(): FakeSource[] {
    return this.sources.filter((source) => !source.ended && !source.stopped);
  }
}

export class FakeWorker implements EngineWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onmessageerror: ((event: unknown) => void) | null = null;
  terminated = false;

  readonly commands: WorkerCommand[] = [];
  private readonly inbox: WorkerCommand[] = [];
  private readonly session: RenderSession;

  constructor(renderMs = 1) {
    let clock = 0;
    this.session = new RenderSession({ now: () => (clock += renderMs) });
  }

  postMessage(message: unknown): void {
    if (this.terminated) return;
    this.commands.push(message as WorkerCommand);
    this.inbox.push(message as WorkerCommand);
  }

  terminate(): void {
    this.terminated = true;
    this.inbox.length = 0;
  }

  /**
   * Deliver everything queued, including commands the engine posts while
   * handling a delivery. Bounded, so a scheduling bug fails rather than hangs.
   */
  flush(maxRounds = 32): void {
    for (let round = 0; round < maxRounds && this.inbox.length > 0; round++) {
      const batch = this.inbox.splice(0, this.inbox.length);
      for (const command of batch) {
        for (const event of this.session.handle(command)) {
          this.deliver(event);
        }
      }
    }
  }

  private deliver(event: WorkerEvent): void {
    this.onmessage?.({ data: event } as MessageEvent);
  }
}
