"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { QualityTier } from "@/core/lib/audio/dsp";
import { useScreensaverInhibit } from "@/core/screensaver/hooks/useScreensaverInhibit";
import type { DriverWarning } from "@/tools/chiptune/lib/audio/instruments/driver";
import { AudioEngine, type PlaybackSnapshot } from "@/tools/chiptune/lib/playback/engine";
import { AuditionPlayer } from "@/tools/chiptune/lib/playback/audition";
import { readQualityPreference } from "@/tools/chiptune/lib/playback/quality";
import type { EngineAudioContext, EngineWorker, PlaybackStats } from "@/tools/chiptune/lib/playback/types";
import type { ChipConfig, Instrument, Song } from "@/tools/chiptune/lib/types";
import { createRenderWorker } from "@/tools/chiptune/worker/renderWorkerFactory";

export interface UsePlaybackOptions {
  /** Built lazily on the first play, which is where the user gesture is. */
  createEngine?: () => AudioEngine;
  quality?: QualityTier;
}

export interface UsePlaybackResult {
  isPlaying: boolean;
  isReady: boolean;
  loop: boolean;
  totalFrames: number;
  sampleRate: number;
  trackPeaks: number[];
  stats: PlaybackStats;
  /** Warnings raised by the last render pass. */
  warnings: DriverWarning[];
  analyser: AnalyserNode | null;

  /**
   * The live position, read on demand.
   *
   * Deliberately not React state: the playhead is moved by a `rAF` loop writing
   * a transform, and 60 re-renders a second across a grid of clips is the most
   * likely source of jank in this tool.
   */
  getPositionFrame: () => number;
  /**
   * Peak level per track for the chunk currently sounding, read on demand.
   *
   * Same reasoning as `getPositionFrame`: the mixer's meters are written into
   * the DOM from a `rAF` loop, so they need a live read rather than a value that
   * re-renders the editor five times a second.
   */
  getTrackPeaks: () => number[];
  /** Frames converted to song rows, for the playhead and the bar:beat readout. */
  frameToRow: (frame: number) => number;
  rowToFrame: (row: number) => number;

  play: () => Promise<void>;
  pause: () => void;
  stop: () => void;
  seek: (frame: number) => void;
  seekRow: (row: number) => void;
  setLoop: (enabled: boolean) => void;
  setMasterVolume: (volume: number) => void;

  /**
   * Play a single note now.
   *
   * Builds the audio graph on demand, so clicking a piano key works before the
   * transport has ever been started — which is the order a beginner will do it in.
   */
  /** One pitch, or the pitches of a chord to be heard together. */
  audition: (pitch: number | readonly number[], instrument: Instrument, chipConfig?: ChipConfig) => void;
}

const EMPTY_STATS: PlaybackStats = {
  queueDepth: 0,
  pending: 0,
  underruns: 0,
  lastRenderMs: 0,
  realtimeRatio: 0,
};

/**
 * Bind the transport to a component.
 *
 * The engine is created on the first `play` rather than on mount, because a
 * browser leaves an `AudioContext` suspended until a user gesture — building it
 * during render would produce a context that never starts. Song changes are
 * pushed through `patch`, so editing while it plays is heard rather than queued.
 */
export function usePlayback(song: Song | null, options: UsePlaybackOptions = {}): UsePlaybackResult {
  const engineRef = useRef<AudioEngine | null>(null);
  const auditionRef = useRef<AuditionPlayer | null>(null);
  /**
   * Whether a song has been handed to the engine.
   *
   * A ref rather than a read of `snapshot`, because `snapshot` answers "has the
   * engine emitted anything", which is a different question: `subscribe` emits
   * immediately, so merely auditioning a note made it non-null and the first
   * Play then skipped `load` for the rest of the session. It also cannot be
   * dropped in favour of loading on every press — `load` bumps the generation
   * and drops the queue, which would turn resume-from-pause into a restart.
   */
  const loadedRef = useRef(false);
  const [snapshot, setSnapshot] = useState<PlaybackSnapshot | null>(null);
  const [warnings, setWarnings] = useState<DriverWarning[]>([]);
  const [loop, setLoopState] = useState(false);
  // State rather than a read through the ref: the scope and meters render
  // against this node, so it has to be a value React knows changed.
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const createEngine = options.createEngine;
  const quality = options.quality;

  const ensureEngine = useCallback((): AudioEngine => {
    if (engineRef.current) return engineRef.current;

    const engine =
      createEngine?.() ??
      new AudioEngine({
        createContext: () => new AudioContext() as unknown as EngineAudioContext,
        createWorker: () => createRenderWorker() as unknown as EngineWorker,
        quality: quality ?? readQualityPreference(),
      });

    engine.subscribe(setSnapshot);
    engine.onWarnings(setWarnings);
    engineRef.current = engine;
    auditionRef.current = new AuditionPlayer({
      getContext: () => engine.audioContext,
      getDestination: () => engine.masterNode,
    });
    return engine;
  }, [createEngine, quality]);

  // Tear down on unmount: an orphaned worker keeps rendering, and an orphaned
  // context keeps an audio device open.
  useEffect(() => {
    return () => {
      auditionRef.current?.stop();
      auditionRef.current = null;
      engineRef.current?.dispose();
      engineRef.current = null;
      // The next engine is a new one and has been handed nothing.
      loadedRef.current = false;
    };
  }, []);

  // Push edits into a running engine. Nothing happens before the first play,
  // which is what keeps this from creating a context outside a gesture.
  useEffect(() => {
    if (song && engineRef.current) engineRef.current.patch(song);
  }, [song]);

  const play = useCallback(async () => {
    if (!song) return;

    const engine = ensureEngine();
    // The first play is also the load; after that the song is already attached
    // and `patch` has been keeping it current. The analyser only exists once the
    // graph does, which is why it is picked up here rather than at construction.
    if (!loadedRef.current) {
      loadedRef.current = true;
      await engine.load(song);
      setAnalyser(engine.analyser);
    }
    engine.setLoop(loop);
    await engine.play();
  }, [song, ensureEngine, loop]);

  const pause = useCallback(() => engineRef.current?.pause(), []);
  const stop = useCallback(() => engineRef.current?.stop(), []);
  const seek = useCallback((frame: number) => engineRef.current?.seek(frame), []);

  const setLoop = useCallback((enabled: boolean) => {
    setLoopState(enabled);
    engineRef.current?.setLoop(enabled);
  }, []);

  const setMasterVolume = useCallback((volume: number) => engineRef.current?.setMasterVolume(volume), []);

  const getPositionFrame = useCallback(() => engineRef.current?.positionFrame ?? 0, []);
  const getTrackPeaks = useCallback(() => engineRef.current?.snapshot().trackPeaks ?? [], []);

  const audition = useCallback(
    (pitch: number | readonly number[], instrument: Instrument, chipConfig?: ChipConfig) => {
      const engine = ensureEngine();
      const player = auditionRef.current;
      if (!player) return;

      // The context may still be suspended on the very first click; resuming is
      // async, so the note is played once it is running rather than dropped.
      engine
        .prepare()
        .then(() => {
          setAnalyser(engine.analyser);
          player.play(pitch, instrument, chipConfig);
        })
        // Reported as the engine reports its own failures; a preview is not worth a message.
        .catch((caught: unknown) => console.error("Chiptune audition failed:", caught));
    },
    [ensureEngine],
  );

  /**
   * Frames per row, from the numbers the worker reported.
   *
   * Zero until a song has loaded — the conversions guard on that rather than
   * dividing by it.
   */
  const framesPerRow = useMemo(() => {
    if (!snapshot || snapshot.frameRate <= 0) return 0;
    return (snapshot.ticksPerRow * snapshot.sampleRate) / snapshot.frameRate;
  }, [snapshot]);

  // Someone listening to a song is not an idle page, but a mouse-based timer
  // cannot tell the difference and would cover the studio up mid-playback.
  useScreensaverInhibit("chiptune-playback", snapshot?.state === "playing");

  const frameToRow = useCallback((frame: number) => (framesPerRow > 0 ? frame / framesPerRow : 0), [framesPerRow]);
  const rowToFrame = useCallback((row: number) => Math.round(row * framesPerRow), [framesPerRow]);
  const seekRow = useCallback((row: number) => seek(rowToFrame(row)), [seek, rowToFrame]);

  return {
    isPlaying: snapshot?.state === "playing",
    isReady: snapshot !== null && snapshot.state !== "idle",
    loop,
    totalFrames: snapshot?.totalFrames ?? 0,
    sampleRate: snapshot?.sampleRate ?? 0,
    trackPeaks: snapshot?.trackPeaks ?? [],
    stats: snapshot?.stats ?? EMPTY_STATS,
    warnings,
    analyser,
    getPositionFrame,
    getTrackPeaks,
    frameToRow,
    rowToFrame,
    play,
    pause,
    stop,
    seek,
    seekRow,
    setLoop,
    setMasterVolume,
    audition,
  };
}
