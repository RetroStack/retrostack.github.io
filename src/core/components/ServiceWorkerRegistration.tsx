/**
 * Service Worker Registration Component
 *
 * Registers the service worker on page load and handles updates.
 * Uses silent update strategy - new versions activate on next visit.
 * Also requests persistent storage to protect user data from eviction.
 *
 * Place this component in the root layout after ToastProvider.
 *
 * @module components/ServiceWorkerRegistration
 */
"use client";

import { useEffect } from "react";
import { useToast } from "@/core/components/toast/useToast";

const STORAGE_INFO_SHOWN_KEY = "retrostack-storage-info-shown";

/**
 * Requests persistent storage from the browser.
 * This protects IndexedDB and localStorage from being evicted under storage pressure.
 * Returns the persistence status.
 */
async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
}> {
  if (!navigator.storage || !navigator.storage.persist) {
    return { supported: false, persisted: false };
  }

  try {
    // Check if already persisted
    const alreadyPersisted = await navigator.storage.persisted();
    if (alreadyPersisted) {
      return { supported: true, persisted: true };
    }

    // Request persistent storage
    const granted = await navigator.storage.persist();
    return { supported: true, persisted: granted };
  } catch (error) {
    console.error("Failed to request persistent storage:", error);
    return { supported: false, persisted: false };
  }
}

/**
 * Registers the service worker for PWA offline functionality.
 * Also requests persistent storage and shows a one-time info message about local storage.
 * Renders nothing (returns null).
 *
 * @example
 * ```tsx
 * // In layout.tsx
 * <body>
 *   <ToastProvider>{children}</ToastProvider>
 *   <ServiceWorkerRegistration />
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

    // Request persistent storage on every page load
    requestPersistentStorage().then(({ supported, persisted }) => {
      if (supported) {
        if (persisted) {
          console.log("Storage is persistent - data is protected from eviction");
        } else {
          console.warn(
            "Persistent storage was not granted - data may be evicted under storage pressure"
          );
        }
      }
    });

    // Show one-time info message about local storage
    const hasShownInfo = localStorage.getItem(STORAGE_INFO_SHOWN_KEY);
    if (!hasShownInfo) {
      // Delay slightly to not compete with initial page render
      const timeoutId = setTimeout(() => {
        showToast(
          "Your data is stored locally in your browser. There is no backend - everything stays on your device.",
          "info"
        );
        localStorage.setItem(STORAGE_INFO_SHOWN_KEY, "true");
      }, 1500);

      return () => clearTimeout(timeoutId);
    }
  }, [showToast]);

  useEffect(() => {
    // Only register service worker if supported
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // Register service worker
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        // Check for updates every hour (silent updates)
        const checkInterval = setInterval(
          () => {
            registration.update();
          },
          60 * 60 * 1000
        ); // 1 hour

        // Cleanup interval on unmount
        return () => clearInterval(checkInterval);
      })
      .catch((error) => {
        console.error("Service Worker registration failed:", error);
      });
  }, []);

  return null;
}
