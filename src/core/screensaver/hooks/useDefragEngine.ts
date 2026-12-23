/**
 * The loop that ties simulation, renderer and audio together.
 *
 * Everything that changes at frame rate is written straight to the canvas and
 * to refs, never to React state. The only state here is what the chrome
 * actually renders - the whole percent and the phase - and both are gated so
 * a re-render happens a few times a second at most rather than fifteen.
 *
 * @module core/screensaver/hooks/useDefragEngine
 */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_COLUMNS,
  DEFAULT_FILL_RATIO,
  DEFAULT_ROWS,
  RENDER_FRAME_MS,
} from "@/core/screensaver/lib/constants";
import { createDriveAudio, type DriveAudio } from "@/core/screensaver/lib/driveAudio";
import { getUnlockedContext, resumeUnlockedContext } from "@/core/screensaver/lib/audioUnlock";
import { advance, createSimulation } from "@/core/screensaver/lib/simulation";
import { computeLayout, drawMap } from "@/core/screensaver/lib/renderer";
import type { Canvas2D, DefragPhase, DefragSimulation, GridLayout } from "@/core/screensaver/lib/types";

export interface UseDefragEngineOptions {
  readonly canvasRef: React.RefObject<HTMLCanvasElement | null>;
  readonly seed: number;
  readonly paused: boolean;
  readonly muted: boolean;
  /** Render a single static frame and never animate. */
  readonly reducedMotion: boolean;
}

export interface UseDefragEngineResult {
  readonly percent: number;
  readonly phase: DefragPhase;
}

/** Size the backing store for the display and draw in CSS pixels. */
function resize(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): { width: number; height: number } {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(canvas.clientWidth));
  const height = Math.max(1, Math.round(canvas.clientHeight));

  if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
    canvas.width = width * ratio;
    canvas.height = height * ratio;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width, height };
}

export function useDefragEngine({
  canvasRef,
  seed,
  paused,
  muted,
  reducedMotion,
}: UseDefragEngineOptions): UseDefragEngineResult {
  const [percent, setPercent] = useState(0);
  const [phase, setPhase] = useState<DefragPhase>("scanning");

  const simRef = useRef<DefragSimulation | null>(null);
  const audioRef = useRef<DriveAudio | null>(null);
  const layoutRef = useRef<GridLayout | null>(null);
  // Read inside the loop rather than closed over, so toggling pause or mute
  // does not tear down and rebuild the simulation.
  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);

  useEffect(() => {
    pausedRef.current = paused;
    // A hidden tab pauses the run and puts the context to sleep, and only the
    // start of a run woke it: after Resume the drive stayed silent. Asking a
    // context that is already running changes nothing.
    if (!paused && audioRef.current) resumeUnlockedContext();
  }, [paused]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // jsdom returns null here, and a screensaver is not worth crashing a page
    // over on any browser that refuses a context either.
    const context = canvas.getContext("2d");
    if (!context) return;

    const sim = createSimulation({
      seed,
      columns: DEFAULT_COLUMNS,
      rows: DEFAULT_ROWS,
      fillRatio: DEFAULT_FILL_RATIO,
      unmovableCount: Math.round(DEFAULT_COLUMNS * DEFAULT_ROWS * 0.005),
      badCount: 2,
    });
    simRef.current = sim;

    let box = resize(canvas, context);
    let layout = computeLayout(box.width, box.height, sim.config.columns, sim.config.rows);
    layoutRef.current = layout;
    drawMap(context as Canvas2D, sim.clusters, layout, null, box.width, box.height);
    // No setState here: a fresh simulation opens at zero percent and
    // "scanning", which is exactly what this hook already initialises to.
    // Assigning it again would only cost a cascading render.

    // Reduced motion gets the opening frame and nothing else. A full-screen
    // animated takeover is precisely what that preference is asking to avoid,
    // and the CSS allowlist in globals.css cannot see a rAF loop.
    if (reducedMotion) return;

    // Audio only if a gesture already unlocked a context. If the page was
    // loaded and abandoned there is nothing to resume, and the run is silent.
    //
    // The graph is built now but not started: `resume()` is asynchronous, so
    // the context is still suspended at this point. Starting the drone here
    // would schedule its spin-up ramp against a clock that is not yet moving,
    // and the ramp would already be in the past by the time sound arrives.
    // The loop below starts it on the first frame where the context is really
    // running.
    const audioContext = getUnlockedContext();
    if (audioContext && resumeUnlockedContext()) {
      const audio = createDriveAudio({ context: audioContext, seed });
      audioRef.current = audio;
      audio.setMuted(mutedRef.current);
    }
    let spunUp = false;

    let frame = 0;
    let lastFrameAt = performance.now();
    let carryMs = 0;
    let lastPercent = sim.percent;
    let lastPhase: DefragPhase = sim.phase;

    const step = (now: number) => {
      frame = requestAnimationFrame(step);

      const sinceLastFrame = now - lastFrameAt;
      // Capped repaint. 15fps is what the original redrew at, and a 60Hz loop
      // over this much high-contrast area is both a battery drain and a
      // photosensitivity hazard.
      if (sinceLastFrame < RENDER_FRAME_MS) return;
      lastFrameAt = now;

      if (pausedRef.current) return;

      const result = advance(sim, sinceLastFrame, carryMs);
      carryMs = result.carryMs;

      const next = resize(canvas, context);
      if (next.width !== box.width || next.height !== box.height) {
        box = next;
        layout = computeLayout(box.width, box.height, sim.config.columns, sim.config.rows);
        layoutRef.current = layout;
        drawMap(context as Canvas2D, sim.clusters, layout, null, box.width, box.height);
      } else if (result.dirty.length > 0) {
        drawMap(context as Canvas2D, sim.clusters, layout, result.dirty);
      }

      const audio = audioRef.current;
      if (audio && !spunUp && audioContext?.state === "running") {
        spunUp = true;
        audio.spinUp();
      }

      // Transients are dispatched only while the context is genuinely running.
      // Scheduling them against a suspended clock would pile every one of them
      // onto the same frozen timestamp, and their `onended` would never fire,
      // so the nodes would accumulate for as long as the run lasted. Having
      // spun up once is not enough: the context sleeps again whenever the tab
      // is hidden, and wakes a moment after it is asked to.
      if (audio && spunUp && audioContext?.state === "running") {
        for (const event of result.events) {
          if (event.type === "seek") audio.seek(event.distance, sim.totalClusters);
          else if (event.type === "read") audio.read();
          else if (event.type === "write") audio.write();
          else if (event.type === "park") audio.park();
        }
      }

      // React only hears about whole percents and phase changes, so the chrome
      // re-renders a handful of times a second rather than on every frame.
      if (sim.percent !== lastPercent) {
        lastPercent = sim.percent;
        setPercent(sim.percent);
      }
      if (sim.phase !== lastPhase) {
        lastPhase = sim.phase;
        setPhase(sim.phase);
      }
    };

    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
      audioRef.current?.dispose();
      audioRef.current = null;
      simRef.current = null;
    };
  }, [canvasRef, seed, reducedMotion]);

  return { percent, phase };
}
