/**
 * Service Worker Registration Component
 *
 * Registers the service worker on page load and handles updates.
 * Uses silent update strategy - new versions activate on next visit.
 * Under next dev it registers nothing and removes any leftover registration,
 * because path-named dev chunks served cache-first would pin a tab to stale code.
 * It does not ask the browser to keep the site's storage: the filesystem asks
 * after the first save (`core/vfs/lib/persistence`), when there is something to keep.
 *
 * Place this component in the root layout after ToastProvider.
 *
 * @module components/ServiceWorkerRegistration
 */
"use client";

import { useEffect } from "react";
import { useToast } from "@/core/components/toast/useToast";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_STORAGE_INFO_SHOWN } from "@/core/lib/storage/keys";
import { createLogger } from "@/core/lib/log";

const workerLog = createLogger("service-worker");

const storage = createLocalStorageWrapper();

/**
 * Registers the service worker for PWA offline functionality.
 * Also shows a one-time info message about local storage.
 * Renders nothing (returns null).
 *
 * @example
 * ```tsx
 * // In layout.tsx - must be INSIDE ToastProvider, since this component
 * // calls useToast.
 * <body>
 *   <ToastProvider>
 *     {children}
 *     <ServiceWorkerRegistration />
 *   </ToastProvider>
 * </body>
 * ```
 */
export function ServiceWorkerRegistration() {
  const { showToast } = useToast();

  useEffect(() => {
    // Only run in browser environment
    if (typeof window === "undefined") {
      return;
    }

    // Show one-time info message about local storage
    const hasShownInfo = storage.getItem(CORE_STORAGE_KEY_STORAGE_INFO_SHOWN);
    if (!hasShownInfo) {
      // Delay slightly to not compete with initial page render
      const timeoutId = setTimeout(() => {
        showToast(
          "Your data is stored locally in your browser. There is no backend - everything stays on your device.",
          "info"
        );
        try {
          storage.setItem(CORE_STORAGE_KEY_STORAGE_INFO_SHOWN, "true");
        } catch {
          // Storage is denied: the notice simply shows again next time
        }
      }, 1500);

      return () => clearTimeout(timeoutId);
    }
  }, [showToast]);

  useEffect(() => {
    // Only register service worker if supported
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // next dev names chunks by path rather than by content, so the worker's
    // cache-first handling of /_next/static/ would pin a tab to the chunks it
    // first saw and hide every later edit. A registration left behind by an
    // earlier session keeps doing exactly that until it is removed.
    if (process.env.NODE_ENV === "development") {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const registration of registrations) {
            registration.unregister();
          }
        })
        .catch(() => undefined);
      return;
    }

    let checkInterval: ReturnType<typeof setInterval> | undefined;
    let unmounted = false;

    // A new worker takes control immediately (the worker calls skipWaiting and
    // clients.claim), so an already-open page can have its controller swapped
    // underneath it. Its cached chunks belong to the previous build and may
    // have been deleted by the deploy. Tell the user rather than reloading for
    // them - this app is an editor, and a forced reload could discard work
    // that has not been saved yet.
    //
    // controllerchange also fires when the very first worker claims a page
    // that had no controller (first visit, hard reload, an evicted
    // registration). That page is already on the newest version, so only a
    // page that had a controller when it loaded has anything to reload for.
    const hadController = navigator.serviceWorker.controller !== null;
    const handleControllerChange = () => {
      if (!hadController) {
        return;
      }
      // It waits to be answered. The reload is the user's to make: see above.
      showToast("A new version of RetroStack is available. Reload to update.", "info", {
        duration: null,
        action: { label: "Reload", onClick: () => window.location.reload() },
      });
    };
    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    // Register service worker
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        if (unmounted) {
          return;
        }
        // Check for updates every hour (silent updates)
        checkInterval = setInterval(
          () => {
            // Offline, the check rejects. Nothing is wrong with the page, and the next hour asks again.
            registration.update().catch((error: unknown) => workerLog.debug("the check for a new version failed:", error));
          },
          60 * 60 * 1000
        ); // 1 hour
      })
      .catch((error) => {
        workerLog.error("registration failed:", error);
      });

    // Returning the cleanup from inside .then() would make it the promise's
    // resolution value, not the effect's cleanup - the interval would then run
    // for the lifetime of the page.
    return () => {
      unmounted = true;
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      if (checkInterval !== undefined) {
        clearInterval(checkInterval);
      }
    };
  }, [showToast]);

  return null;
}
