/**
 * PWA Install Prompt Hook
 *
 * Manages the PWA installation prompt for supported browsers.
 * Captures the beforeinstallprompt event and provides methods
 * to trigger installation.
 *
 * Features:
 * - Detects if app is installable (not already installed)
 * - Captures browser install prompt
 * - Detects iOS (requires manual Add to Home Screen)
 * - SSR-safe with mounted state
 *
 * @module hooks/useInstallPrompt
 */
"use client";

import { useState, useEffect, useCallback } from "react";

/**
 * BeforeInstallPromptEvent interface for the PWA install prompt
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface UseInstallPromptResult {
  /** Whether the app can be installed (prompt available or iOS) */
  canInstall: boolean;
  /** Whether this is iOS (requires manual installation) */
  isIOS: boolean;
  /** Whether the app is already installed as PWA */
  isInstalled: boolean;
  /** Trigger the native install prompt (non-iOS only) */
  promptInstall: () => Promise<boolean>;
  /** Whether the hook has mounted (for SSR safety) */
  mounted: boolean;
}

/**
 * Hook for managing PWA installation
 *
 * @returns Install prompt state and methods
 *
 * @example
 * ```tsx
 * const { canInstall, isIOS, promptInstall } = useInstallPrompt();
 *
 * if (canInstall) {
 *   return (
 *     <button onClick={() => isIOS ? showInstructions() : promptInstall()}>
 *       Install App
 *     </button>
 *   );
 * }
 * ```
 */
export function useInstallPrompt(): UseInstallPromptResult {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Check if running in standalone mode (already installed)
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR-safe hydration from browser state
    setIsInstalled(isStandalone);

    // Detect iOS. An iPad says it is a Macintosh, and a Mac has no touch
    // screen: a "Mac" with several touch points is an iPad, which like the
    // iPhone has no install prompt and needs the manual steps.
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent) || (/macintosh/.test(userAgent) && window.navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);

    // Check for early-captured prompt from layout script
    const earlyPrompt = (window as { __pwaInstallPrompt?: BeforeInstallPromptEvent }).__pwaInstallPrompt;
    if (earlyPrompt) {
      setDeferredPrompt(earlyPrompt);
    }

    // Capture beforeinstallprompt event for future prompts
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      (window as { __pwaInstallPrompt?: BeforeInstallPromptEvent }).__pwaInstallPrompt = e as BeforeInstallPromptEvent;
    };

    // Listen for app installed event
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      (window as { __pwaInstallPrompt?: BeforeInstallPromptEvent | null }).__pwaInstallPrompt = null;
      setIsInstalled(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    setMounted(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;

    /*
     * The browser's prompt can be shown once, whatever the answer. So it is
     * given up before it is shown, here and on the window where the next page
     * would find it: kept after a "no", the button stayed and a second click
     * called prompt() on the spent event, which rejects. The offer comes back
     * when the browser makes a new one.
     */
    setDeferredPrompt(null);
    (window as { __pwaInstallPrompt?: BeforeInstallPromptEvent | null }).__pwaInstallPrompt = null;

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      return outcome === "accepted";
    } catch (cause) {
      // Refused by the browser: no gesture, or a prompt already used elsewhere.
      console.warn("The install prompt could not be shown:", cause);
      return false;
    }
  }, [deferredPrompt]);

  const canInstall = !isInstalled && (deferredPrompt !== null || isIOS);

  return {
    canInstall,
    isIOS,
    isInstalled,
    promptInstall,
    mounted,
  };
}
