/**
 * Playback: rendered chunks queued against the AudioContext clock.
 *
 * The renderer runs in a worker and hands back short blocks of samples. Each
 * becomes an `AudioBuffer` played by an `AudioBufferSourceNode` started at an
 * exact time on the context clock, so consecutive chunks butt up against each
 * other sample-accurately — the browser's audio thread does the timing, not a
 * JavaScript timer.
 *
 * Chunk requests chain from `source.onended` rather than from `setInterval`,
 * because a background tab throttles timers but keeps the audio clock running.
 *
 * ## Why not an AudioWorklet
 *
 * A worklet would remove the queue entirely, but a blob-URL worklet is blocked
 * by this site's CSP (`script-src` has no `blob:`), so it would need a build
 * step emitting a second bundle — and playback and export would then run
 * different builds of the same DSP. The queue keeps one bundle and one testable
 * invariant. Its cost is latency when the song changes, bounded here by
 * `patch` invalidating every queued chunk beyond the one currently sounding.
 */

import type { QualityTier } from "@/core/lib/audio/dsp";
import { createLogger } from "@/core/lib/log";
import type { DriverWarning } from "@/tools/chiptune/lib/audio/instruments/driver";
import type { Song, TrackId } from "@/tools/chiptune/lib/types";
import type { EngineAudioContext, EngineWorker, PlaybackState, PlaybackStats } from "@/tools/chiptune/lib/playback/types";
import type { WorkerCommand, WorkerEvent } from "@/tools/chiptune/worker/protocol";

/** Chunk length. Long enough to survive a slow render, short enough to edit against. */
export const DEFAULT_CHUNK_SECONDS = 0.2;

/** How many chunks to keep in flight or scheduled ahead of the clock. */
export const DEFAULT_QUEUE_DEPTH = 3;

/**
 * How far ahead of "now" the first chunk of a run is scheduled.
 *
 * Starting at `currentTime` exactly would be in the past by the time the buffer
 * is connected, which some browsers render as a click.
 */
const START_LEAD_SECONDS = 0.06;

/**
 * Read what a worker `error` event is willing to say.
 *
 * A worker whose script fails to load reports an `ErrorEvent` with an empty
 * `message` in most browsers, so the filename is often the only clue and a bare
 * `String(event)` would print `[object Event]`.
 */
export function describeWorkerFailure(event: unknown): string {
  const error = event as Partial<ErrorEvent> | null;
  const parts = [error?.message, error?.filename].filter(
    (part): part is string => typeof part === "string" && part.length > 0,
  );
  return parts.length > 0 ? `render worker error: ${parts.join(" at ")}` : "the render worker failed to start";
}

const log = createLogger("chiptune");

/**
 * What the user is told when playback stops by itself. Whole sentences, with
 * nothing of the worker's in them: its message and the address of its script
 * go to the console. Play is the way to try again, because a failed run is
 * dropped and a dead worker replaced on the next one.
 */
export const RENDERER_FAILED = "Playback stopped: the audio renderer failed. Press Play to try again.";
/** The browser would not make an audio context, or would not let it sound. */
export const NO_AUDIO = "This browser could not start audio.";

export interface AudioEngineOptions {
  createContext: () => EngineAudioContext;
  createWorker: () => EngineWorker;
  chunkSeconds?: number;
  queueDepth?: number;
  quality?: QualityTier;
}

export interface PlaybackSnapshot {
  state: PlaybackState;
  /** Song position in frames, derived from the context clock. */
  positionFrame: number;
  totalFrames: number;
  sampleRate: number;
  /** Engine tick rate, so a frame position can be turned into a row. */
  frameRate: number;
  ticksPerRow: number;
  /** The swing of the song being rendered, which with `ticksPerRow` says where a row falls. */
  swing: number;
  trackIds: TrackId[];
  /** Peak level per track over the chunk currently sounding. */
  trackPeaks: number[];
  stats: PlaybackStats;
  /** Why playback last stopped by itself, in words for the user. Null once a song is loaded or played again. */
  lastError: string | null;
}

interface ScheduledChunk {
  source: AudioBufferSourceNode;
  /** Context time this chunk starts at. */
  when: number;
  endTime: number;
  startFrame: number;
  frames: number;
  trackPeaks: number[];
}

export class AudioEngine {
  private readonly options: Required<Omit<AudioEngineOptions, "createContext" | "createWorker">> &
    Pick<AudioEngineOptions, "createContext" | "createWorker">;

  private context: EngineAudioContext | null = null;
  private worker: EngineWorker | null = null;
  private master: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;

  private song: Song | null = null;
  private generation = 0;
  private nextChunkId = 0;

  private state: PlaybackState = "idle";
  private scheduled: ScheduledChunk[] = [];
  private pending = 0;
  private underruns = 0;
  private lastRenderMs = 0;
  private realtimeRatio = 0;

  /** Where the next chunk should start on the context clock. */
  private nextStartTime = 0;
  /** Where the next chunk starts in the song, used before any chunk is playing. */
  private cursorFrame = 0;
  /** Set once the worker reports there is nothing left to render. */
  private exhausted = false;
  /** The generation whose failure has been reported, so that it is reported once. */
  private failedGeneration = -1;

  private totalFrames = 0;
  /** Where the song's last row ends, from the worker. Zero until it has said. */
  private songEndFrame = 0;
  /** The song frame the next chunk asked for will start at. */
  private requestFrame = 0;
  private frameRate = 0;
  private ticksPerRow = 0;
  private swing = 0;
  private trackIds: TrackId[] = [];
  private loopEnabled = false;

  private readonly listeners = new Set<(snapshot: PlaybackSnapshot) => void>();
  private readonly warningListeners = new Set<(warnings: DriverWarning[]) => void>();
  private readonly failureListeners = new Set<(message: string) => void>();
  private lastError: string | null = null;

  constructor(options: AudioEngineOptions) {
    this.options = {
      chunkSeconds: DEFAULT_CHUNK_SECONDS,
      queueDepth: DEFAULT_QUEUE_DEPTH,
      quality: "accurate",
      ...options,
    };
  }

  // -------------------------------------------------------------------------
  // Subscriptions
  // -------------------------------------------------------------------------

  subscribe(listener: (snapshot: PlaybackSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  onWarnings(listener: (warnings: DriverWarning[]) => void): () => void {
    this.warningListeners.add(listener);
    return () => this.warningListeners.delete(listener);
  }

  /** Told once for each time playback fails, with what the snapshot's `lastError` then holds. */
  onFailure(listener: (message: string) => void): () => void {
    this.failureListeners.add(listener);
    return () => this.failureListeners.delete(listener);
  }

  /** For the scope and the master level meter. Null until the graph exists. */
  get analyser(): AnalyserNode | null {
    return this.analyserNode;
  }

  /**
   * The output context, shared with auditions so a preview and playback use one
   * device. Null until the graph exists.
   */
  get audioContext(): EngineAudioContext | null {
    return this.context;
  }

  /** The node auditions should route into, so master volume applies to them too. */
  get masterNode(): AudioNode | null {
    return this.master;
  }

  snapshot(): PlaybackSnapshot {
    return {
      state: this.state,
      positionFrame: this.positionFrame,
      totalFrames: this.totalFrames,
      sampleRate: this.context?.sampleRate ?? 0,
      frameRate: this.frameRate,
      ticksPerRow: this.ticksPerRow,
      swing: this.swing,
      trackIds: this.trackIds,
      trackPeaks: this.currentChunk()?.trackPeaks ?? [],
      stats: {
        queueDepth: this.scheduled.length,
        pending: this.pending,
        underruns: this.underruns,
        lastRenderMs: this.lastRenderMs,
        realtimeRatio: this.realtimeRatio,
      },
      lastError: this.lastError,
    };
  }

  /**
   * Song position in frames.
   *
   * Read from the context clock via the chunk currently sounding, so it stays
   * true even if the main thread has been busy — a position counted in
   * JavaScript would drift exactly when a UI stutter makes it most visible.
   */
  get positionFrame(): number {
    const chunk = this.currentChunk();
    if (!chunk || !this.context) return this.cursorFrame;
    const elapsed = Math.max(0, this.context.currentTime - chunk.when);
    return Math.min(chunk.startFrame + Math.round(elapsed * this.context.sampleRate), this.totalFrames);
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  /**
   * Attach a song, creating the audio graph and worker on first use.
   *
   * Must be called from a user gesture the first time: browsers start an
   * AudioContext suspended until one happens.
   */
  /**
   * Build the audio graph without attaching a song.
   *
   * Auditioning a note is a user gesture in its own right, and someone will
   * click a piano key long before they press play — this is what lets that make
   * a sound without pretending a song is loaded.
   */
  async prepare(): Promise<void> {
    // Rejects where the browser gives no audio, for the caller to deal with: a
    // preview that makes no sound is not playback failing, and is not said as such.
    this.buildGraph();
    await this.context?.resume();
  }

  /**
   * `startSeconds` is where in the song to begin: a place chosen before there
   * was anything loaded to seek in. In seconds, because frames need this
   * context's sample rate, which nothing outside has until the graph exists.
   */
  async load(song: Song, startSeconds = 0): Promise<void> {
    this.song = song;
    this.lastError = null;
    if (this.ensureGraph() === null) return;
    this.setState("loading");
    this.reload(Math.max(0, Math.round(startSeconds * (this.context?.sampleRate ?? 0))));
    await this.resumeContext();
  }

  /**
   * Take an edited song mid-playback.
   *
   * Everything queued beyond the chunk currently sounding is dropped and
   * re-rendered from the new song, so an edit is heard within about one chunk
   * rather than at the end of the queue. The sounding chunk is left alone —
   * cutting it would click.
   */
  patch(song: Song): void {
    this.song = song;
    if (!this.context || this.state === "idle") return;

    // Resume where the retained chunk *ends*, not where it is currently
    // sounding.
    //
    // `dropQueuedChunks({ keepCurrent: true })` lets the chunk under the
    // playhead finish and sets `nextStartTime` to its `endTime`, so whatever is
    // re-rendered is scheduled after it. Reloading from `positionFrame` — the
    // frame sounding *inside* that chunk — therefore re-rendered audio the
    // listener had already heard and played it a second time. Measured across
    // two runs, every edit made during playback jumped the playhead backwards
    // by 210-275 ms: 34.65 to 32.85, 56.53 to 55.95, 83.25 to 81.07. A control
    // run with no edits jumped backwards zero times.
    const current = this.currentChunk();
    const wasPlaying = this.state === "playing";
    const resumeFrom = current ? current.startFrame + current.frames : this.positionFrame;
    this.dropQueuedChunks({ keepCurrent: true });
    // As an edit, which the worker takes without starting its chips over.
    this.reload(resumeFrom, true);
    if (wasPlaying) this.fill();
  }

  async play(): Promise<void> {
    if (!this.song) return;
    this.lastError = null;
    const newWorker = this.ensureGraph();
    if (newWorker === null) return;
    if (!(await this.resumeContext())) return;

    if (this.state === "playing") return;
    if (this.exhausted && this.scheduled.length === 0) this.seek(0);
    // A worker made just now, in place of one that died, has no song yet.
    else if (newWorker) this.reload(this.cursorFrame);

    this.setState("playing");
    this.nextStartTime = Math.max(this.nextStartTime, (this.context?.currentTime ?? 0) + START_LEAD_SECONDS);
    this.fill();
  }

  stop(): void {
    if (this.state === "idle") return;
    this.cursorFrame = 0;
    this.dropQueuedChunks();
    this.reload(0);
    this.setState("stopped");
  }

  /** Stop where it stands, keeping the position. */
  pause(): void {
    if (this.state !== "playing") return;
    const resumeFrom = this.positionFrame;
    this.dropQueuedChunks();
    this.reload(resumeFrom);
    this.setState("stopped");
  }

  seek(frame: number): void {
    const target = Math.max(0, Math.min(Math.round(frame), this.totalFrames));
    const wasPlaying = this.state === "playing";
    this.dropQueuedChunks();
    this.cursorFrame = target;
    this.exhausted = false;
    // Under a new generation, as a pause is. A bare seek kept the old one, and
    // chunks asked for before it, not yet answered, came back looking wanted:
    // a moment of the old place was heard and the position jumped back.
    this.reload(target);
    this.nextStartTime = (this.context?.currentTime ?? 0) + START_LEAD_SECONDS;
    if (wasPlaying) this.fill();
    else this.emit();
  }

  setLoop(enabled: boolean): void {
    this.loopEnabled = enabled;
    // Turning the loop on after a song has already run out should start it
    // again, rather than needing a stop and a play.
    if (enabled && this.state === "playing" && this.exhausted) this.restartForLoop();
  }

  setMasterVolume(volume: number): void {
    if (this.master) this.master.gain.value = Math.max(0, Math.min(1, volume));
  }

  dispose(): void {
    this.dropQueuedChunks();
    this.post({ type: "dispose" });
    this.worker?.terminate();
    this.worker = null;
    void this.context?.close();
    this.context = null;
    this.master = null;
    this.analyserNode = null;
    this.listeners.clear();
    this.warningListeners.clear();
    this.failureListeners.clear();
    this.state = "idle";
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  /**
   * `buildGraph` for a run. Answers whether it made a worker, or null where
   * the browser gave no audio or no worker: that has been said by then
   * (`fail`), and there is nothing to go on with.
   *
   * A browser that refuses a context throws. The throw used to leave `load`
   * and `play` as a rejection, which said nothing unless the caller happened
   * to catch it.
   */
  private ensureGraph(): boolean | null {
    try {
      return this.buildGraph();
    } catch (caught) {
      // With a context made, it is the worker that could not be.
      this.fail(this.context ? RENDERER_FAILED : NO_AUDIO, caught);
      return null;
    }
  }

  /** Build what is missing of the graph, throwing where the browser will not. Answers whether it made a worker. */
  private buildGraph(): boolean {
    if (!this.context) {
      const context = this.options.createContext();
      const master = context.createGain();
      const analyser = context.createAnalyser();
      master.connect(analyser);
      analyser.connect(context.destination);

      this.context = context;
      this.master = master;
      this.analyserNode = analyser;
    }
    if (this.worker) return false;

    const worker = this.options.createWorker();
    worker.onmessage = (event: MessageEvent) => this.receive(event.data as WorkerEvent);
    // A worker that fails to load answers nothing at all, and without these the
    // transport shows Pause over silence for ever with nothing in the console.
    worker.onerror = (event: unknown) => this.workerDied(worker, describeWorkerFailure(event));
    worker.onmessageerror = () => this.workerDied(worker, "a message from the render worker could not be read");
    this.worker = worker;
    return true;
  }

  /** Ask the browser to let the context sound. Answers false, having said so, where it will not. */
  private async resumeContext(): Promise<boolean> {
    try {
      await this.context?.resume();
      return true;
    } catch (caught) {
      this.fail(NO_AUDIO, caught);
      return false;
    }
  }

  /**
   * A worker that failed is let go, so that the next attempt gets a new one.
   *
   * One whose script never loaded is dead for good. Kept, it was posted to
   * again on the next Play and nothing ever came back: Pause over silence,
   * the state `fail` exists to end.
   */
  private workerDied(worker: EngineWorker, message: string): void {
    if (this.worker === worker) {
      worker.terminate();
      this.worker = null;
    }
    this.fail(RENDERER_FAILED, message);
  }

  /**
   * Send the current song to the worker under a fresh generation, to go on
   * from `frame`. `asEdit` sends it as a patch: the worker then keeps the
   * renderer it has where it can, and the sound goes on without a break.
   */
  private reload(frame: number, asEdit = false): void {
    if (!this.song || !this.context) return;

    this.generation += 1;
    this.exhausted = false;
    this.pending = 0;
    this.cursorFrame = frame;
    this.requestFrame = frame;

    const song = { generation: this.generation, song: this.song, sampleRate: this.context.sampleRate, quality: this.options.quality };
    if (asEdit) {
      this.post({ type: "patch", ...song, frame });
      return;
    }
    this.post({ type: "load", ...song });
    if (frame > 0) this.post({ type: "seek", generation: this.generation, frame });
  }

  /** Request chunks until the queue is as deep as configured. */
  private fill(): void {
    if (this.state !== "playing" || this.exhausted || !this.context) return;

    const chunk = Math.max(1, Math.round(this.options.chunkSeconds * this.context.sampleRate));
    while (this.scheduled.length + this.pending < this.options.queueDepth) {
      let frames = chunk;
      /*
       * A looped song turns at its last row. Left to run out, each pass also
       * played the tail kept for the final notes to die away, then waited out
       * a scheduling lead before it began again: a hole in the loop every time
       * round. So the pass is asked for only as far as the last row, the
       * worker is sent back to the top in the same generation, and the chunks
       * that follow are scheduled straight on from the ones before. Notes
       * still ringing at the turn are cut there.
       */
      if (this.loopEnabled && this.songEndFrame > 0) {
        if (this.requestFrame >= this.songEndFrame) {
          this.post({ type: "seek", generation: this.generation, frame: 0 });
          this.requestFrame = 0;
        }
        frames = Math.min(chunk, this.songEndFrame - this.requestFrame);
      }
      this.pending += 1;
      this.post({ type: "render", generation: this.generation, chunkId: this.nextChunkId++, frames });
      this.requestFrame += frames;
    }
    this.emit();
  }

  private receive(event: WorkerEvent): void {
    if (event.type === "ready") return;
    // Late arrivals from a superseded song are exactly what the generation is for.
    if (event.generation !== this.generation) return;

    switch (event.type) {
      case "loaded":
        this.totalFrames = event.totalFrames;
        this.songEndFrame = event.songEndFrame;
        this.frameRate = event.frameRate;
        this.ticksPerRow = event.ticksPerRow;
        this.swing = event.swing;
        this.trackIds = event.trackIds;
        if (this.state === "loading") this.setState("stopped");
        else this.emit();
        return;

      case "chunk":
        this.pending = Math.max(0, this.pending - 1);
        this.scheduleChunk(event);
        return;

      case "warnings":
        for (const listener of this.warningListeners) listener(event.warnings);
        return;

      case "error":
        this.pending = Math.max(0, this.pending - 1);
        // Once for a song that fails. Each chunk asked for with it fails as
        // well, and has nothing to add.
        if (this.failedGeneration === event.generation) return;
        this.failedGeneration = event.generation;
        this.fail(RENDERER_FAILED, event.message, ...(event.stack ? [event.stack] : []));
        return;
    }
  }

  /**
   * Give up on the current run, loudly.
   *
   * Every way rendering can fail used to leave the transport in `playing` with
   * an empty queue: the button read Pause, the playhead never moved, and there
   * was nothing to press but reload. Dropping back to `stopped` is what makes
   * the button tell the truth, and it lets the next Play try again from a clean
   * queue rather than resuming a run that is not happening.
   */
  private fail(message: string, ...detail: unknown[]): void {
    // `message` is for the user and is kept; what went wrong, and where, is for the console.
    log.error("playback failed:", ...detail);
    this.lastError = message;
    this.exhausted = true;
    this.dropQueuedChunks();
    if (this.state === "playing" || this.state === "loading") this.setState("stopped");
    else this.emit();
    for (const listener of this.failureListeners) listener(message);
  }

  private scheduleChunk(event: Extract<WorkerEvent, { type: "chunk" }>): void {
    const context = this.context;
    if (!context || !this.master || this.state !== "playing") return;

    this.lastRenderMs = event.renderMs;
    const audioSeconds = event.left.length / context.sampleRate;
    this.realtimeRatio = event.renderMs > 0 ? (audioSeconds * 1000) / event.renderMs : Infinity;

    const buffer = context.createBuffer(2, event.left.length, context.sampleRate);
    buffer.copyToChannel(event.left, 0);
    buffer.copyToChannel(event.right, 1);

    // Falling behind the clock is the failure mode this whole design has to
    // survive. Count it, then start from now rather than in the past.
    if (this.nextStartTime < context.currentTime) {
      this.underruns += 1;
      this.nextStartTime = context.currentTime;
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.master);

    const when = this.nextStartTime;
    const chunk: ScheduledChunk = {
      source,
      when,
      endTime: when + audioSeconds,
      startFrame: event.startFrame,
      frames: event.left.length,
      trackPeaks: event.trackPeaks,
    };
    source.onended = () => this.chunkEnded(chunk);
    source.start(when);

    this.scheduled.push(chunk);
    this.nextStartTime = chunk.endTime;
    this.cursorFrame = event.startFrame + event.left.length;

    if (event.finished) this.exhausted = true;
    else this.fill();

    this.emit();
  }

  private chunkEnded(chunk: ScheduledChunk): void {
    const index = this.scheduled.indexOf(chunk);
    if (index === -1) return;
    this.scheduled.splice(index, 1);

    if (this.state !== "playing") {
      this.emit();
      return;
    }

    if (!this.exhausted) {
      this.fill();
      return;
    }

    if (this.scheduled.length > 0) {
      this.emit();
      return;
    }

    // Nothing left to render and nothing left sounding.
    if (this.loopEnabled) this.restartForLoop();
    else this.stop();
  }

  /**
   * Start the song again without going through stop.
   *
   * The worker's renderer is reused rather than reloaded — a seek to zero is
   * all a loop needs, and reloading would drop the queue it is about to refill.
   */
  private restartForLoop(): void {
    this.exhausted = false;
    this.cursorFrame = 0;
    this.requestFrame = 0;
    this.post({ type: "seek", generation: this.generation, frame: 0 });
    this.nextStartTime = Math.max(this.nextStartTime, (this.context?.currentTime ?? 0) + START_LEAD_SECONDS);
    this.fill();
  }

  /**
   * Cancel scheduled chunks.
   *
   * `keepCurrent` spares the one already sounding, which is what an edit wants.
   */
  private dropQueuedChunks({ keepCurrent = false }: { keepCurrent?: boolean } = {}): void {
    const current = keepCurrent ? this.currentChunk() : null;

    for (const chunk of this.scheduled) {
      if (chunk === current) continue;
      chunk.source.onended = null;
      try {
        chunk.source.stop();
      } catch {
        // A source that never started throws; nothing to undo either way.
      }
    }

    this.scheduled = current ? [current] : [];
    this.pending = 0;
    this.nextStartTime = current ? current.endTime : (this.context?.currentTime ?? 0) + START_LEAD_SECONDS;
  }

  /** The chunk covering the context clock right now. */
  private currentChunk(): ScheduledChunk | null {
    if (!this.context) return null;
    const now = this.context.currentTime;
    for (const chunk of this.scheduled) {
      if (now >= chunk.when && now < chunk.endTime) return chunk;
    }
    return this.scheduled[0] ?? null;
  }

  private post(command: WorkerCommand): void {
    this.worker?.postMessage(command);
  }

  private setState(state: PlaybackState): void {
    this.state = state;
    this.emit();
  }

  private emit(): void {
    const snapshot = this.snapshot();
    for (const listener of this.listeners) listener(snapshot);
  }
}
