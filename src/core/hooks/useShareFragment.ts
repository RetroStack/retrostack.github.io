/**
 * Share Fragment Hook
 *
 * A share link carries its content in the URL's fragment, so that no server
 * is sent it. This reads the fragment and decodes it for the page the link
 * opens: loading where there is no address to read (the page is prerendered),
 * then what the fragment holds, or why it could not be opened.
 *
 * The fragment is followed, not read once: a second link pasted over the
 * first differs only in its fragment, which the browser changes in place,
 * leaving the page standing.
 *
 * @module core/hooks/useShareFragment
 */
"use client";

import { useMemo, useSyncExternalStore } from "react";
import { errorMessage } from "@/core/lib/errors";

export type ShareFragment<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: T; error: null }
  | { status: "error"; data: null; error: string };

export interface ShareFragmentMessages {
  /** Said of a link with no fragment */
  missingMessage: string;
  /** Said when the decoder fails without saying why */
  fallbackError: string;
}

const LOADING = { status: "loading", data: null, error: null } as const;

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readFragment = () => window.location.hash.slice(1);
const noAddress = () => null;

/**
 * @param decode - Turns the fragment into what it holds, or throws saying why
 *   it cannot. It must be the same function on every render: a fragment is
 *   decoded again when it changes.
 */
export function useShareFragment<T>(decode: (fragment: string) => T, { missingMessage, fallbackError }: ShareFragmentMessages): ShareFragment<T> {
  const fragment = useSyncExternalStore<string | null>(subscribe, readFragment, noAddress);

  return useMemo((): ShareFragment<T> => {
    if (fragment === null) return LOADING;
    if (!fragment) return { status: "error", data: null, error: missingMessage };
    try {
      return { status: "ready", data: decode(fragment), error: null };
    } catch (caught) {
      return { status: "error", data: null, error: errorMessage(caught, fallbackError) };
    }
  }, [fragment, decode, missingMessage, fallbackError]);
}
