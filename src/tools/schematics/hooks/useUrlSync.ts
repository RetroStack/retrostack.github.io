import { useEffect } from "react";
import { writeLink, type LinkContext } from "@/tools/schematics/lib/viewer/urlState";
import type { ViewerStore } from "@/tools/schematics/lib/viewer/viewerStore";

/** Browsers limit how often history entries may be replaced; this keeps well below that. */
const WRITE_DELAY_MS = 250;

/**
 * Keeps the address bar a link to what is on screen, replacing the history entry as the view changes.
 * `identity` is an encoded `name=value` pair naming the project, for routes whose path does not
 * (the view route's `file=<id>`); it is kept first in the query through every write.
 */
export function useUrlSync(store: ViewerStore, ctx: LinkContext, identity?: string): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = () => {
      const query = [identity, writeLink(store.getState(), ctx)].filter(Boolean).join("&");
      const search = query ? `?${query}` : "";
      if (search !== window.location.search) window.history.replaceState(null, "", `${window.location.pathname}${search}${window.location.hash}`);
    };
    const unsubscribe = store.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(write, WRITE_DELAY_MS);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [store, ctx, identity]);
}
