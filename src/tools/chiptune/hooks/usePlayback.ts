"use client";

import { createLogger } from "@/core/lib/log";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { QualityTier } from "@/core/lib/audio/dsp";
import { useScreensaverInhibit } from "@/core/screensaver/hooks/useScreensaverInhibit";
import type { DriverWarning } from "@/tools/chiptune/lib/audio/instruments/driver";
import { AudioEngine, type PlaybackSnapshot } from "@/tools/chiptune/lib/playback/engine";
import { AuditionPlayer } from "@/tools/chiptune/lib/playback/audition";
import { rowsToSeconds, rowToTick, tickToRow } from "@/tools/chiptune/lib/model/position";
import { readQualityPreference } from "@/tools/chiptune/lib/playback/quality";
import type { EngineAudioContext, EngineWorker, PlaybackStats } from "@/tools/chiptune/lib/playback/types";
import type { ChipConfig, Instrument, Song } from "@/tools/chiptune/lib/types";
import { createRenderWorker } from "@/tools/chiptune/worker/renderWorkerFactory";

const log = createLogger("chiptune");

export interface UsePlaybackOptions {
  /** Built lazily on the first play, which is where the user gesture is, for the tier asked for by then. */
  createEngine?: (quality: QualityTier) => AudioEngine;
  /** The tier an engine is built for. After a change of it, `resetEngine` ends the engine built for the old one. */
  quality?: QualityTier;
  /** Told once each time playback fails, with the words `lastError` then holds: for a toast. */
  onFailure?: (message: string) => void;
}

export interface UsePlaybackResult {
  isPlaying: boolean;
  isReady: boolean;
  loop: boolean;
  totalFrames: number;
  sampleRate: number;
  trackPeaks: number[];
  stats: PlaybackStats;
  /** Why playback last stopped by itself, or would not start. Null once it is played again. */
  lastError: string | null;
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
   * End the engine, keeping the place.
   *
   * An engine is built for one quality tier, worker and filters. After a
   * change of tier this stops playback and lets the old engine go; the next
   * Play builds one for the new tier and starts from where the song was.
   */
  resetEngine: () => void;

  /**
   * Play a single note now.
   *
   * Builds the audio graph on demand, so clicking a piano key works before the
   * transport has ever been started — which is the order a beginner will do it in.
   */
  /** One pitch, or the pitches of a chord to be heard together. */
  audition: (pitch: number | readonly number[], instrument: Instrument, chipConfig?: ChipConfig) => void;
}

/** A sample rate to count frames in before there is an audio context to ask. */
const NOMINAL_SAMPLE_RATE = 48_000;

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
  /**
   * A row chosen on the ruler before anything is loaded.
   *
   * Rows become frames through numbers the worker reports with a loaded song,
   * and nothing is loaded until the first Play, so a click on the ruler before
   * then came out as frame zero, sent to an engine that did not exist. The row
   * is kept instead: the playhead is drawn at it, and the first Play starts
   * from it.
   */
  const [pendingRow, setPendingRow] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<PlaybackSnapshot | null>(null);
  const [warnings, setWarnings] = useState<DriverWarning[]>([]);
  const [loop, setLoopState] = useState(false);
  // State rather than a read through the ref: the scope and meters render
  // against this node, so it has to be a value React knows changed.
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const createEngine = options.createEngine;
  const quality = options.quality;
  // Through a ref: the engine is made once, and is to tell whichever callback the page has now.
  const onFailureRef = useRef(options.onFailure);
  useEffect(() => {
    onFailureRef.current = options.onFailure;
  }, [options.onFailure]);

  const ensureEngine = useCallback((): AudioEngine => {
    if (engineRef.current) return engineRef.current;

    const tier = quality ?? readQualityPreference();
    const engine =
      createEngine?.(tier) ??
      new AudioEngine({
        createContext: () => new AudioContext() as unknown as EngineAudioContext,
        createWorker: () => createRenderWorker() as unknown as EngineWorker,
        quality: tier,
      });

    engine.subscribe(setSnapshot);
    engine.onWarnings(setWarnings);
    engine.onFailure((message) => onFailureRef.current?.(message));
    engineRef.current = engine;
    auditionRef.current = new AuditionPlayer({
      getContext: () => engine.audioContext,
      getDestination: () => engine.masterNode,
    });
    return engine;
  }, [createEngine, quality]);

  /** End the engine and what stands on it: its worker, its audio device and the audition player. */
  const disposeEngine = useCallback(() => {
    auditionRef.current?.stop();
    auditionRef.current = null;
    engineRef.current?.dispose();
    engineRef.current = null;
    // The next engine is a new one and has been handed nothing.
    loadedRef.current = false;
  }, []);

  // Tear down on unmount: an orphaned worker keeps rendering, and an orphaned
  // context keeps an audio device open.
  useEffect(() => disposeEngine, [disposeEngine]);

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
      setPendingRow(null);
      await engine.load(song, pendingRow === null ? 0 : rowsToSeconds(pendingRow, song.tempo));
      // The browser gave no audio, which the engine has said. Nothing is
      // attached, so the next press is a first play again, from the same place.
      if (engine.snapshot().lastError !== null) {
        loadedRef.current = false;
        setPendingRow(pendingRow);
        return;
      }
      setAnalyser(engine.analyser);
    }
    engine.setLoop(loop);
    await engine.play();
  }, [song, ensureEngine, loop, pendingRow]);

  const pause = useCallback(() => engineRef.current?.pause(), []);
  const stop = useCallback(() => {
    // Back to the start, also from a place chosen before anything played.
    setPendingRow(null);
    engineRef.current?.stop();
  }, []);
  const seek = useCallback((frame: number) => engineRef.current?.seek(frame), []);

  const setLoop = useCallback((enabled: boolean) => {
    setLoopState(enabled);
    engineRef.current?.setLoop(enabled);
  }, []);

  const setMasterVolume = useCallback((volume: number) => engineRef.current?.setMasterVolume(volume), []);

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
        .catch((caught: unknown) => log.error("an audition could not sound:", caught));
    },
    [ensureEngine],
  );

  /**
   * Frames per row, from the numbers the worker reported.
   *
   * Until a song has loaded there are none, and a row's length comes from the
   * song's own tempo, at the context's rate if there is one yet and a nominal
   * rate if not. That rate only has to be the same in both directions: it is
   * what lets a place on the ruler be chosen, and shown, before the first Play.
   */
  const framesPerRow = useMemo(() => {
    if (snapshot && snapshot.frameRate > 0) return (snapshot.ticksPerRow * snapshot.sampleRate) / snapshot.frameRate;
    return song ? rowsToSeconds(1, song.tempo) * (snapshot?.sampleRate || NOMINAL_SAMPLE_RATE) : 0;
  }, [snapshot, song]);

  // Someone listening to a song is not an idle page, but a mouse-based timer
  // cannot tell the difference and would cover the studio up mid-playback.
  useScreensaverInhibit("chiptune-playback", snapshot?.state === "playing");

  // The swing of the song the worker is rendering, as its frames are; until one has loaded, the song's own.
  const swing = snapshot && snapshot.frameRate > 0 ? snapshot.swing : (song?.tempo.swing ?? 0);

  const frameToRow = useCallback((frame: number) => tickToRow(frame, framesPerRow, swing), [framesPerRow, swing]);
  const rowToFrame = useCallback((row: number) => Math.round(rowToTick(row, framesPerRow, swing)), [framesPerRow, swing]);
  const seekRow = useCallback(
    (row: number) => {
      if (loadedRef.current) seek(rowToFrame(row));
      else setPendingRow(Math.max(0, row));
    },
    [seek, rowToFrame],
  );
  const getPositionFrame = useCallback(
    () => (pendingRow !== null ? rowToFrame(pendingRow) : (engineRef.current?.positionFrame ?? 0)),
    [pendingRow, rowToFrame],
  );

  const resetEngine = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    // Where the song was, in rows: the next engine may count frames at another rate.
    const row = loadedRef.current ? frameToRow(engine.positionFrame) : pendingRow;
    disposeEngine();
    // A disposed engine says nothing more, so what it last said is taken back here.
    setSnapshot(null);
    setWarnings([]);
    setAnalyser(null);
    setPendingRow(row !== null && row > 0 ? row : null);
  }, [disposeEngine, frameToRow, pendingRow]);

  return {
    isPlaying: snapshot?.state === "playing",
    isReady: snapshot !== null && snapshot.state !== "idle",
    loop,
    totalFrames: snapshot?.totalFrames ?? 0,
    sampleRate: snapshot?.sampleRate ?? 0,
    trackPeaks: snapshot?.trackPeaks ?? [],
    stats: snapshot?.stats ?? EMPTY_STATS,
    lastError: snapshot?.lastError ?? null,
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
    resetEngine,
    audition,
  };
}
