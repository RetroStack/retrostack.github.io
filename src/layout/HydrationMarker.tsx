"use client";

import { useEffect } from "react";

/**
 * Marks the document as hydrated (`html[data-hydrated]`) from the root
 * layout's first client effect. The end-to-end suite waits on it before
 * driving a page: the `load` event only says every script has run, not that
 * React owns the DOM, and a click on a server-rendered control before
 * hydration is lost.
 */
export function HydrationMarker() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);
  return null;
}
