/**
 * The screensaver mount point.
 *
 * Lives in the root layout and renders nothing at all until a run starts, so
 * an idle page pays for an interval and a handful of passive listeners and
 * nothing else. The overlay is loaded lazily, which keeps the canvas, the
 * synth and the Win95 chrome out of the initial bundle for the great majority
 * of visits that never reach it.
 *
 * @module core/screensaver/Screensaver
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePrefersReducedMotion } from "@/core/hooks/useMediaQuery";
import { useIdleTimer } from "@/core/screensaver/hooks/useIdleTimer";
import { useScreensaver } from "@/core/screensaver/hooks/useScreensaver";
import { useScreensaverSettings } from "@/core/screensaver/hooks/useScreensaverSettings";
import { installAudioUnlock } from "@/core/screensaver/lib/audioUnlock";

const ScreensaverOverlay = dynamic(
  () => import("@/core/screensaver/components/ScreensaverOverlay").then((m) => m.ScreensaverOverlay),
  { ssr: false },
);

export function Screensaver() {
  const { settings, update } = useScreensaverSettings();
  const { isRunning, inhibited, start, stop } = useScreensaver();
  const reducedMotion = usePrefersReducedMotion();
  const [seed, setSeed] = useState(1);

  // Arm the audio context on the first gesture the page ever sees. Five
  // minutes later there will be no gesture to hang one off, and a context
  // built outside one is permanently locked on iOS.
  useEffect(() => {
    if (settings.enabled) installAudioUnlock();
  }, [settings.enabled]);

  const onIdle = useCallback(() => {
    // A fresh disk per run. Read here rather than during render, and only at
    // the moment a run actually begins.
    setSeed(Date.now() & 0x7fffffff);
    start("auto");
  }, [start]);

  useIdleTimer({
    timeoutMs: settings.timeoutMs,
    // Reduced motion never auto-arms: a full-screen animated takeover is
    // exactly what that preference asks to avoid. A manual launch is still
    // honoured, because the user asked for it - it just holds one frame.
    enabled: settings.enabled && !reducedMotion && !isRunning && !inhibited,
    onIdle,
  });

  if (!isRunning) return null;

  return (
    <ScreensaverOverlay
      driveLetter={settings.driveLetter}
      reducedMotion={reducedMotion}
      seed={seed}
      muted={settings.muted}
      autoStart={settings.enabled}
      onMuteToggle={() => update({ muted: !settings.muted })}
      onAutoStartToggle={() => update({ enabled: !settings.enabled })}
      onClose={stop}
    />
  );
}
