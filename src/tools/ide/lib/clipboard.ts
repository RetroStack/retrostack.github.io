/**
 * Clipboard access with feature detection and error reporting.
 *
 * `navigator.clipboard` is undefined outside a secure context — serving this app over
 * plain HTTP on a LAN address is a realistic setup for a local emulator, and the bare
 * calls this replaces threw a TypeError inside the click handler. Even in a secure
 * context a write can reject (document not focused, permission denied), and none of the
 * call sites had a .catch, so the failure surfaced only as an unhandled rejection while
 * the UI claimed success.
 *
 * The detection, the fallback and the wording are the site's (`core/lib/clipboard`);
 * this module reports the outcome through the IDE's toasts.
 */

import { copyText, readText } from "@/core/lib/clipboard";
import { useToastStore } from "@/tools/ide/store/toast-store";

/**
 * Copy text, reporting success or failure to the user.
 * @param successMessage shown as a toast when the copy lands; omit for silent success.
 */
export async function copyToClipboard(
  text: string,
  successMessage?: string,
): Promise<boolean> {
  const toast = useToastStore.getState();
  const result = await copyText(text);
  if (!result.ok) {
    toast.addToast(result.message, "error");
    return false;
  }
  if (successMessage) toast.addToast(successMessage, "success");
  return true;
}

/** Read text from the clipboard, or null if unavailable/denied. */
export async function readFromClipboard(): Promise<string | null> {
  const result = await readText();
  if (result.ok) return result.text;
  useToastStore.getState().addToast(result.message, "error");
  return null;
}
