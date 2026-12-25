/**
 * Logs a render failure, once for each error, and draws nothing.
 *
 * Both of the app's error fallbacks mount it: the one for a page logged what
 * failed, and the one for the layout above every page logged nothing. The
 * line carries Next's digest where the error has one, which is what ties a
 * report to an error the server forwarded (in a static export, rarely).
 *
 * It leans on nothing but the logger, so the root fallback can mount it with
 * the layout gone.
 *
 * @module core/components/LoggedFailure
 */
"use client";

import { useEffect } from "react";
import { createLogger } from "@/core/lib/log";

const log = createLogger("app");

export function LoggedFailure({ error, what }: { error: Error & { digest?: string }; what: string }) {
  useEffect(() => {
    log.error(`${what}:`, error, ...(error.digest ? [`digest ${error.digest}`] : []));
  }, [error, what]);
  return null;
}
