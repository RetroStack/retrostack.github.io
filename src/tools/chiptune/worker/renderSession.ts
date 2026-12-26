/**
 * What the render worker actually does, minus the worker.
 *
 * The worker file itself is three lines of plumbing around this class. Keeping
 * the behaviour here is what makes it testable: jsdom has no `Worker`, and a
 * test that cannot check generation handling or the chunk cursor would leave
 * the two things most likely to go wrong uncovered.
 */

import type { SongRenderer as SongRendererType } from "@/tools/chiptune/lib/audio/renderer";
import { SongRenderer } from "@/tools/chiptune/lib/audio/renderer";
import type { QualityTier } from "@/core/lib/audio/dsp";
import type { Song } from "@/tools/chiptune/lib/types";
import type { WorkerCommand, WorkerEvent } from "@/tools/chiptune/worker/protocol";
import { errorMessage } from "@/core/lib/errors";

export interface RenderSessionOptions {
  /**
   * Wall clock for the render-time diagnostic.
   *
   * Injected rather than called directly so tests are not timing-dependent.
   * It never reaches the audio — only the `?debug=audio` HUD reads it.
   */
  now?: () => number;
}

export class RenderSession {
  private renderer: SongRendererType | null = null;
  private generation = -1;
  private frame = 0;
  /** What the renderer in use was built for, besides its song: a patch keeps it only for the same. */
  private builtWith: { quality: QualityTier; solo: boolean } = { quality: "accurate", solo: false };
  private readonly now: () => number;

  constructor(options: RenderSessionOptions = {}) {
    this.now = options.now ?? (() => (typeof performance !== "undefined" ? performance.now() : 0));
  }

  /**
   * Handle one command and return the events it produced.
   *
   * Returning events rather than posting them keeps this side free of worker
   * globals, and lets a test assert on exactly what would have been sent.
   */
  handle(command: WorkerCommand): WorkerEvent[] {
    if (command.type === "dispose") {
      this.renderer = null;
      this.generation = -1;
      this.frame = 0;
      return [];
    }

    // Nothing loaded is a real fault, not a stale command, and it has to be
    // answered before the generation check below — the session starts at
    // generation -1, so an engine that renders without loading first mismatches
    // and would be dismissed as superseded. That is silence with no diagnostic:
    // the transport sits in `playing` and no event ever comes back.
    const bringsSong = command.type === "load" || command.type === "patch";
    if (!bringsSong && !this.renderer) return this.notLoaded(command.generation);

    // A command from a superseded generation is the normal case after an edit,
    // not an error — the engine has already moved on.
    if (!bringsSong && command.generation !== this.generation) return [];

    try {
      switch (command.type) {
        case "load":
          return this.load(command);
        case "patch":
          return this.patch(command);
        case "seek":
          return this.seek(command);
        case "render":
          return this.render(command);
      }
    } catch (caught) {
      return [
        {
          type: "error",
          generation: command.generation,
          message: errorMessage(caught, "Render failed"),
          ...(caught instanceof Error && caught.stack ? { stack: caught.stack } : {}),
        },
      ];
    }
  }

  private load(command: Extract<WorkerCommand, { type: "load" }>): WorkerEvent[] {
    // The song before is gone whether or not this one can be loaded. Building
    // the renderer can throw, and when it did the old song stayed, under its
    // own generation: what was then asked of the new one looked left over
    // from before an edit and was dropped without a word. With nothing loaded
    // it is answered, with "No song is loaded".
    this.renderer = null;
    this.generation = command.generation;
    this.frame = 0;
    this.renderer = new SongRenderer(command.song, {
      sampleRate: command.sampleRate,
      quality: command.quality,
      soloTrackId: command.soloTrackId,
    });
    this.builtWith = { quality: command.quality, solo: command.soloTrackId !== undefined };

    return [this.loaded(this.renderer, command)];
  }

  /**
   * An edited song, to go on with from a frame. The renderer is kept where it
   * can take the song: same output, and every chip as it was. Its chips and
   * filters then go on as they are, and the edit is heard without the jump a
   * new renderer makes of it.
   */
  private patch(command: Extract<WorkerCommand, { type: "patch" }>): WorkerEvent[] {
    const renderer = this.renderer;
    const fits = renderer !== null && renderer.sampleRate === command.sampleRate && this.builtWith.quality === command.quality && !this.builtWith.solo;

    // As for a load: nothing is loaded until the song has been taken.
    this.renderer = null;
    this.generation = command.generation;
    this.frame = command.frame;

    if (fits && renderer.patch(command.song, command.frame)) {
      this.renderer = renderer;
      return [this.loaded(renderer, command)];
    }

    const events = this.load({ type: "load", generation: command.generation, song: command.song, sampleRate: command.sampleRate, quality: command.quality });
    this.seek({ type: "seek", generation: command.generation, frame: command.frame });
    return events;
  }

  private loaded(renderer: SongRenderer, command: { generation: number; song: Song }): WorkerEvent {
    return {
      type: "loaded",
      generation: command.generation,
      totalFrames: renderer.totalFrames,
      songEndFrame: renderer.songEndFrame,
      sampleRate: renderer.sampleRate,
      frameRate: renderer.frameRate,
      ticksPerRow: renderer.ticksPerRow,
      swing: renderer.swing,
      trackIds: command.song.tracks.map((track) => track.id),
    };
  }

  private seek(command: Extract<WorkerCommand, { type: "seek" }>): WorkerEvent[] {
    if (!this.renderer) return this.notLoaded(command.generation);
    this.renderer.seek(command.frame);
    this.frame = command.frame;
    return [];
  }

  private render(command: Extract<WorkerCommand, { type: "render" }>): WorkerEvent[] {
    const renderer = this.renderer;
    if (!renderer) return this.notLoaded(command.generation);

    const startFrame = this.frame;
    const started = this.now();
    const block = renderer.render(command.frames);
    const renderMs = this.now() - started;
    this.frame = startFrame + command.frames;

    const events: WorkerEvent[] = [
      {
        type: "chunk",
        generation: command.generation,
        chunkId: command.chunkId,
        startFrame,
        left: block.left,
        right: block.right,
        trackPeaks: block.trackPeaks,
        finished: renderer.finished,
        renderMs,
      },
    ];

    // Warnings are drained rather than accumulated, so a loop does not report
    // the same out-of-range note on every pass.
    if (renderer.warnings.length > 0) {
      events.push({ type: "warnings", generation: command.generation, warnings: [...renderer.warnings] });
      renderer.clearWarnings();
    }

    return events;
  }

  private notLoaded(generation: number): WorkerEvent[] {
    return [{ type: "error", generation, message: "No song is loaded" }];
  }
}
