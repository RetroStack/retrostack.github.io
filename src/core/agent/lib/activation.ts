/**
 * What an agent's call cannot do without the user.
 *
 * A call arrives with no user gesture, so anything the browser reserves for
 * one — starting audio, above all — can begin only once the user has
 * interacted with the page at some point (sticky activation). Rather than let
 * such a call hang on a promise that never settles, a tool checks first and
 * fails with `needs-user-gesture`, after telling the user what to do.
 *
 * @module core/agent/lib/activation
 */

import { AgentToolError } from "@/core/agent/lib/registry";

/** Whether the user has interacted with this page. Browsers without the User Activation API are given the benefit of the doubt. */
export function hasStickyActivation(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.userActivation?.hasBeenActive ?? true;
}

/** What the user is asked, where a call wants something the browser holds back until they have clicked the page. */
export const activationRequest = (what: string): string => `An AI agent wants to ${what}. Click anywhere on the page to allow it.`;

/**
 * Go on only if the page may start what the call wants. Otherwise ask the
 * user, through `notify`, for the click it needs, and fail the call so the
 * agent can try again after it.
 */
export function ensureUserActivation(what: string, notify?: (message: string) => void): void {
  if (hasStickyActivation()) return;
  notify?.(activationRequest(what));
  throw new AgentToolError(
    "needs-user-gesture",
    `The browser lets the page ${what} only after the user has clicked it. Ask them to click anywhere on the page, then call again.`,
  );
}
