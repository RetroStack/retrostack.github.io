/**
 * What Files shows when an action fails
 *
 * @module tools/files/lib/failures
 */
import { createLogger } from "@/core/lib/log";
import { describeVfsError, logUnexpectedCause } from "@/core/vfs/lib/errors";

const log = createLogger("files");

/**
 * The sentence for a failed action: the file system's own reason where it
 * gave one, else `fallback`. A cause that is not the file system's refusal is
 * logged as "could not <action>", since the fallback does not carry it.
 */
export function failureText(cause: unknown, fallback: string, action: string): string {
  logUnexpectedCause(log, `could not ${action}`, cause);
  return describeVfsError(cause, fallback);
}
