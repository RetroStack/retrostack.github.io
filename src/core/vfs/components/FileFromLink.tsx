/**
 * The file a link from Files names
 *
 * Files opens a document in its tool with `?file=<id>`. A tool that holds one
 * working copy takes that as a request, made once: this hands the id over and
 * takes the parameter off the address, so a reload does not open the file
 * again over what has been typed since.
 *
 * Reading the address makes a prerendered page render on the client, up to
 * the nearest Suspense boundary. The boundary is here, around nothing but the
 * reader, so the page that renders this stays in the static HTML.
 *
 * @module core/vfs/components/FileFromLink
 */

"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { useLatest } from "@/core/hooks/useLatest";

export interface FileFromLinkProps {
  /** Called once for a link, with the id of the file it names. */
  onFile: (id: string) => void;
  /** The parameter a file type's link carries (`openParam`). */
  param?: string;
}

export function FileFromLink(props: FileFromLinkProps) {
  return (
    <Suspense fallback={null}>
      <LinkReader {...props} />
    </Suspense>
  );
}

function LinkReader({ onFile, param = "file" }: FileFromLinkProps) {
  // Null outside the app's router, as in a test that renders a page by itself.
  const params = useSearchParams() as ReadonlyURLSearchParams | null;
  const id = params?.get(param) ?? null;
  const latest = useLatest(onFile);
  /** The request already handed over: an effect run twice does not make it twice. */
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!id || handled.current === id) return;
    handled.current = id;
    latest.current(id);

    // The router follows the native history, so the parameter is gone for it too.
    const rest = new URLSearchParams(window.location.search);
    rest.delete(param);
    const query = rest.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }, [id, param, latest]);

  return null;
}
